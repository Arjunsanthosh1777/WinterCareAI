import crypto from 'node:crypto';
import { PublishCommand } from '@aws-sdk/client-sns';
import { awsConfig, snsClient } from '../config/aws.ts';
import { db } from './store.ts';
import type { NotificationItem, UserRole } from '../../src/types/wintercare.ts';

export async function dispatchNotification(params: {
  message: string;
  type: NotificationItem['type'];
  userId?: string;
  roleTarget?: UserRole | 'all';
  relatedId?: string;
}): Promise<NotificationItem> {
  const item: NotificationItem = {
    notificationId: `ntf-${crypto.randomBytes(4).toString('hex')}`,
    userId: params.userId,
    roleTarget: params.roleTarget || 'all',
    message: params.message,
    type: params.type,
    isRead: false,
    relatedId: params.relatedId,
    createdAt: new Date().toISOString(),
  };

  db.addNotification(item);

  if (snsClient && awsConfig.snsTopicArn) {
    try {
      await snsClient.send(
        new PublishCommand({
          TopicArn: awsConfig.snsTopicArn,
          Subject: `WinterCare AI: ${params.type.toUpperCase()}`,
          Message: params.message,
        })
      );
    } catch (err) {
      console.warn('SNS publish skipped:', (err as Error).message);
    }
  }

  return item;
}
