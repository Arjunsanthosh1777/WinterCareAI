import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, ScanCommand } from '@aws-sdk/lib-dynamodb';
import { recommendSheltersForDonation } from '../services/aiMatching.ts';
import type { Donation, Shelter, ShelterRequest } from '../../src/types/wintercare.ts';

const region = process.env.AWS_REGION || 'ap-south-1';
const tablePrefix = process.env.DYNAMODB_TABLE_PREFIX || 'wintercare_';
const ddb = DynamoDBDocumentClient.from(new DynamoDBClient({ region }));

export interface LambdaEvent {
  body?: string;
}

export async function handler(event: LambdaEvent) {
  try {
    const payload = event.body ? (JSON.parse(event.body) as { donation?: Donation }) : {};
    if (!payload.donation) {
      return {
        statusCode: 400,
        body: JSON.stringify({ error: 'donation payload is required' }),
      };
    }

    const [sheltersScan, requestsScan] = await Promise.all([
      ddb.send(new ScanCommand({ TableName: `${tablePrefix}Shelters`, Limit: 100 })),
      ddb.send(new ScanCommand({ TableName: `${tablePrefix}Requests`, Limit: 200 })),
    ]);

    const shelters = (sheltersScan.Items || []) as Shelter[];
    const requests = (requestsScan.Items || []) as ShelterRequest[];

    const recommendations = await recommendSheltersForDonation(
      payload.donation,
      shelters,
      requests
    );

    return {
      statusCode: 200,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ recommendations }),
    };
  } catch (err) {
    return {
      statusCode: 500,
      body: JSON.stringify({ error: (err as Error).message }),
    };
  }
}
