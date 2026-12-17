import { PublishCommand, SNSClient } from '@aws-sdk/client-sns';

const region = process.env.AWS_REGION || 'ap-south-1';
const topicArn = process.env.AWS_SNS_TOPIC_ARN || '';
const sns = new SNSClient({ region });

export interface NotificationLambdaEvent {
  body?: string;
}

export async function handler(event: NotificationLambdaEvent) {
  try {
    const payload = event.body
      ? (JSON.parse(event.body) as { subject?: string; message?: string })
      : {};

    if (!payload.message) {
      return {
        statusCode: 400,
        body: JSON.stringify({ error: 'message is required' }),
      };
    }

    if (!topicArn) {
      return {
        statusCode: 503,
        body: JSON.stringify({ error: 'AWS_SNS_TOPIC_ARN not configured' }),
      };
    }

    const result = await sns.send(
      new PublishCommand({
        TopicArn: topicArn,
        Subject: payload.subject || 'WinterCare AI Alert',
        Message: payload.message,
      })
    );

    return {
      statusCode: 200,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ messageId: result.MessageId }),
    };
  } catch (err) {
    return {
      statusCode: 500,
      body: JSON.stringify({ error: (err as Error).message }),
    };
  }
}
