import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb';
import { S3Client } from '@aws-sdk/client-s3';
import { BedrockRuntimeClient } from '@aws-sdk/client-bedrock-runtime';
import { SNSClient } from '@aws-sdk/client-sns';
import { CognitoIdentityProviderClient } from '@aws-sdk/client-cognito-identity-provider';
import type { SystemCapabilities } from '../../src/types/wintercare.ts';

const region = process.env.AWS_REGION || 'ap-south-1';
const hasAwsCreds = Boolean(
  process.env.AWS_ACCESS_KEY_ID &&
  process.env.AWS_SECRET_ACCESS_KEY &&
  process.env.AWS_ACCESS_KEY_ID.trim() !== '' &&
  process.env.AWS_SECRET_ACCESS_KEY.trim() !== ''
);

export const awsConfig = {
  region,
  hasAwsCreds,
  dynamoPrefix: process.env.DYNAMODB_TABLE_PREFIX || '',
  s3Bucket: process.env.AWS_S3_BUCKET || '',
  bedrockModelId: process.env.AWS_BEDROCK_MODEL_ID || 'anthropic.claude-3-haiku-20240307-v1:0',
  snsTopicArn: process.env.AWS_SNS_TOPIC_ARN || '',
  cognitoUserPoolId: process.env.AWS_COGNITO_USER_POOL_ID || '',
  cognitoClientId: process.env.AWS_COGNITO_CLIENT_ID || '',
};

export const ddbDocClient =
  hasAwsCreds && awsConfig.dynamoPrefix
    ? DynamoDBDocumentClient.from(new DynamoDBClient({ region }))
    : null;

export const s3Client =
  hasAwsCreds && awsConfig.s3Bucket ? new S3Client({ region }) : null;

export const bedrockClient = hasAwsCreds
  ? new BedrockRuntimeClient({ region })
  : null;

export const snsClient =
  hasAwsCreds && awsConfig.snsTopicArn ? new SNSClient({ region }) : null;

export const cognitoClient =
  awsConfig.cognitoUserPoolId && awsConfig.cognitoClientId
    ? new CognitoIdentityProviderClient({ region })
    : null;

export function getSystemCapabilities(): SystemCapabilities {
  const geminiConfigured = Boolean(
    process.env.GEMINI_API_KEY &&
    process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY' &&
    process.env.GEMINI_API_KEY.trim() !== ''
  );

  return {
    mode: ddbDocClient ? 'aws' : 'local-demo',
    dynamodbConfigured: Boolean(ddbDocClient),
    s3Configured: Boolean(s3Client),
    bedrockConfigured: Boolean(bedrockClient),
    snsConfigured: Boolean(snsClient),
    cognitoConfigured: Boolean(awsConfig.cognitoUserPoolId && awsConfig.cognitoClientId),
    geminiConfigured,
  };
}
