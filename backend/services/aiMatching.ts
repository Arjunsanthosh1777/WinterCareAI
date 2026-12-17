import { InvokeModelCommand } from '@aws-sdk/client-bedrock-runtime';
import { GoogleGenAI } from '@google/genai';
import { awsConfig, bedrockClient } from '../config/aws.ts';
import type {
  Donation,
  DonationCategory,
  MatchRecommendation,
  Shelter,
  ShelterRequest,
} from '../../src/types/wintercare.ts';

function toRadians(deg: number): number {
  return (deg * Math.PI) / 180;
}

export function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = toRadians(lat2 - lat1);
  const dLon = toRadians(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRadians(lat1)) *
      Math.cos(toRadians(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10;
}

const RELATED_CATEGORIES: Record<DonationCategory, DonationCategory[]> = {
  Blankets: ['Other essentials', 'Winter clothing'],
  Jackets: ['Sweaters', 'Winter clothing'],
  Sweaters: ['Jackets', 'Winter clothing'],
  'Winter clothing': ['Jackets', 'Sweaters', 'Blankets'],
  Gloves: ['Socks', 'Winter clothing'],
  Socks: ['Gloves', 'Winter clothing'],
  'Other essentials': ['Blankets', 'Winter clothing'],
};

function computeDeterministicMatches(
  donation: Donation,
  shelters: Shelter[],
  requests: ShelterRequest[]
): Array<Omit<MatchRecommendation, 'explanation' | 'aiProvider'>> {
  const results: Array<Omit<MatchRecommendation, 'explanation' | 'aiProvider'>> = [];

  for (const shelter of shelters) {
    if (shelter.verificationStatus === 'Flagged') continue;

    const openRequests = requests.filter(
      (r) => r.shelterId === shelter.shelterId && r.status !== 'Fulfilled'
    );

    // Pick best matching open request for this shelter, or score against shelter general urgency
    let bestRequest: ShelterRequest | undefined;
    let bestCategoryScore = 10;

    for (const req of openRequests) {
      let catScore = 10;
      if (req.itemCategory === donation.category) {
        catScore = 30;
      } else if (RELATED_CATEGORIES[donation.category]?.includes(req.itemCategory)) {
        catScore = 18;
      }
      if (!bestRequest || catScore > bestCategoryScore) {
        bestRequest = req;
        bestCategoryScore = catScore;
      }
    }

    const activeUrgency = bestRequest ? bestRequest.urgency : shelter.urgency;
    const urgencyScore = activeUrgency === 'Urgent' ? 30 : activeUrgency === 'Moderate' ? 20 : 10;

    const distanceKm = haversineKm(
      donation.latitude || 8.5241,
      donation.longitude || 76.9366,
      shelter.latitude,
      shelter.longitude
    );
    const distanceScore = Math.max(2, Math.round(20 * Math.max(0, 1 - distanceKm / 350)));

    const neededQty = bestRequest
      ? Math.max(1, bestRequest.quantityRequired - bestRequest.quantityFulfilled)
      : Math.max(5, shelter.totalCapacity - shelter.currentStock);

    const coverageRatio = Math.min(donation.quantity / neededQty, 1);
    const quantityScore = Math.max(6, Math.round(coverageRatio * 20));

    const matchScore = Math.min(
      99,
      bestCategoryScore + urgencyScore + distanceScore + quantityScore
    );

    results.push({
      shelterId: shelter.shelterId,
      shelterName: shelter.organizationName,
      shelterCity: shelter.city,
      verificationStatus: shelter.verificationStatus,
      requestId: bestRequest?.requestId,
      requestedItem: bestRequest?.itemName || `${donation.category} Support`,
      matchScore,
      breakdown: {
        categoryScore: bestCategoryScore,
        urgencyScore,
        distanceScore,
        quantityScore,
      },
      distanceKm,
      urgency: activeUrgency,
      requiredQuantity: neededQty,
    });
  }

  return results.sort((a, b) => b.matchScore - a.matchScore).slice(0, 4);
}

function buildRuleBasedExplanation(
  donation: Donation,
  match: Omit<MatchRecommendation, 'explanation' | 'aiProvider'>
): string {
  const parts: string[] = [];
  if (match.breakdown.categoryScore === 30) {
    parts.push(`Direct ${donation.category.toLowerCase()} match for ${match.requestedItem}`);
  } else {
    parts.push(`Compatible winter relief supply for ${match.shelterName}`);
  }
  if (match.urgency === 'Urgent') {
    parts.push(`marked Urgent (${match.requiredQuantity} units still needed)`);
  } else {
    parts.push(`${match.urgency.toLowerCase()} priority need`);
  }
  parts.push(`located ${match.distanceKm} km away in ${match.shelterCity}`);
  return `${parts.join(', ')}. Allocating ${donation.quantity} units covers ${Math.min(
    100,
    Math.round((donation.quantity / Math.max(1, match.requiredQuantity)) * 100)
  )}% of the shelter's open requirement.`;
}

async function generateBedrockExplanations(
  donation: Donation,
  candidates: Array<Omit<MatchRecommendation, 'explanation' | 'aiProvider'>>
): Promise<string[] | null> {
  if (!bedrockClient) return null;
  try {
    const prompt = `You are WinterCare AI. Explain in 1 concise, plain-language sentence why each shelter is recommended for this donation.
Donation: ${donation.quantity}x ${donation.itemName} (${donation.category}, condition: ${donation.condition}, location: ${donation.location}).
Candidates JSON: ${JSON.stringify(
      candidates.map((c) => ({
        shelter: c.shelterName,
        city: c.shelterCity,
        urgency: c.urgency,
        distanceKm: c.distanceKm,
        needed: c.requiredQuantity,
        score: c.matchScore,
      }))
    )}
Return strictly a JSON array of ${candidates.length} strings, one explanation per candidate in order.`;

    const command = new InvokeModelCommand({
      modelId: awsConfig.bedrockModelId,
      contentType: 'application/json',
      accept: 'application/json',
      body: JSON.stringify({
        anthropic_version: 'bedrock-2023-05-31',
        max_tokens: 450,
        messages: [{ role: 'user', content: prompt }],
      }),
    });

    const response = await bedrockClient.send(command);
    const decoded = new TextDecoder().decode(response.body);
    const parsedBody = JSON.parse(decoded);
    const text: string = parsedBody?.content?.[0]?.text || '';
    const jsonMatch = text.match(/\[[\s\S]*\]/);
    if (jsonMatch) {
      const arr = JSON.parse(jsonMatch[0]);
      if (Array.isArray(arr) && arr.length === candidates.length) {
        return arr.map(String);
      }
    }
    return null;
  } catch (err) {
    console.warn('Bedrock invocation unavailable, falling back:', (err as Error).message);
    return null;
  }
}

async function generateGeminiExplanations(
  donation: Donation,
  candidates: Array<Omit<MatchRecommendation, 'explanation' | 'aiProvider'>>
): Promise<string[] | null> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') return null;

  try {
    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });

    const prompt = `Explain in 1 concise, practical sentence why each shelter is recommended for this winter donation. Focus on urgency, distance, category fit, and quantity impact.
Donation: ${donation.quantity}x ${donation.itemName} (${donation.category}, ${donation.condition}) at ${donation.location}.
Candidates: ${JSON.stringify(
      candidates.map((c) => ({
        shelterName: c.shelterName,
        city: c.shelterCity,
        urgency: c.urgency,
        distanceKm: c.distanceKm,
        requiredQuantity: c.requiredQuantity,
        requestedItem: c.requestedItem,
        matchScore: c.matchScore,
      }))
    )}`;

    const interaction = await ai.interactions.create({
      model: 'gemini-4-hydrogen',
      input: prompt,
      store: false,
      generation_config: { thinking_level: 'low' },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            explanations: {
              type: 'array',
              items: { type: 'string' },
            },
          },
          required: ['explanations'],
        },
      },
    });

    const parsed = JSON.parse(interaction.output_text || '{}') as { explanations?: string[] };
    if (Array.isArray(parsed.explanations) && parsed.explanations.length === candidates.length) {
      return parsed.explanations;
    }
    return null;
  } catch (err) {
    console.warn('Gemini explanation fallback triggered:', (err as Error).message);
    return null;
  }
}

export async function recommendSheltersForDonation(
  donation: Donation,
  shelters: Shelter[],
  requests: ShelterRequest[]
): Promise<MatchRecommendation[]> {
  const deterministic = computeDeterministicMatches(donation, shelters, requests);

  // 1. Try Amazon Bedrock if configured
  let explanations = await generateBedrockExplanations(donation, deterministic);
  let aiProvider = 'Amazon Bedrock';

  // 2. Fallback to Server Gemini AI if configured
  if (!explanations) {
    explanations = await generateGeminiExplanations(donation, deterministic);
    aiProvider = 'Gemini AI';
  }

  // 3. Always provide deterministic rule-based fallback
  if (!explanations) {
    explanations = deterministic.map((m) => buildRuleBasedExplanation(donation, m));
    aiProvider = 'Rule-Based Engine';
  }

  return deterministic.map((m, idx) => ({
    ...m,
    explanation: explanations![idx] || buildRuleBasedExplanation(donation, m),
    aiProvider,
  }));
}

export async function generateDemandInsightsSummary(
  shelters: Shelter[],
  requests: ShelterRequest[],
  donations: Donation[]
): Promise<{ summary: string; priorityCategories: Array<{ category: string; deficit: number }>; provider: string }> {
  const openRequests = requests.filter((r) => r.status !== 'Fulfilled');
  const categoryDeficits = new Map<string, number>();

  for (const r of openRequests) {
    const remaining = Math.max(0, r.quantityRequired - r.quantityFulfilled);
    categoryDeficits.set(r.itemCategory, (categoryDeficits.get(r.itemCategory) || 0) + remaining);
  }

  const priorityCategories = Array.from(categoryDeficits.entries())
    .map(([category, deficit]) => ({ category, deficit }))
    .sort((a, b) => b.deficit - a.deficit);

  const urgentCount = openRequests.filter((r) => r.urgency === 'Urgent').length;
  const availableDonationsCount = donations.filter((d) => d.status === 'Available').length;
  const topCat = priorityCategories[0];

  const fallbackSummary = topCat
    ? `${urgentCount} urgent shelter requests are active across ${shelters.length} shelters. Highest unmet demand is ${topCat.category} (${topCat.deficit} units needed), with ${availableDonationsCount} donor batches currently ready for AI matching.`
    : `All active shelter requests are balanced across ${shelters.length} shelters, with ${availableDonationsCount} available donations ready for dispatch.`;

  const apiKey = process.env.GEMINI_API_KEY;
  if (apiKey && apiKey !== 'MY_GEMINI_API_KEY') {
    try {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
      });
      const interaction = await ai.interactions.create({
        model: 'gemini-4-hydrogen',
        input: `Summarize these winter shelter demand metrics in 2 short sentences for relief coordinators (plain text, no bullet lists): Urgent requests=${urgentCount}, Top shortages=${JSON.stringify(
          priorityCategories.slice(0, 3)
        )}, Available donations=${availableDonationsCount}.`,
        store: false,
        generation_config: { thinking_level: 'low' },
      });
      if (interaction.output_text) {
        return {
          summary: interaction.output_text.trim(),
          priorityCategories,
          provider: bedrockClient ? 'Amazon Bedrock' : 'Gemini AI',
        };
      }
    } catch {
      // fall through to deterministic summary
    }
  }

  return {
    summary: fallbackSummary,
    priorityCategories,
    provider: 'Rule-Based Engine',
  };
}
