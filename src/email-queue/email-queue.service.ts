import { randomUUID } from 'node:crypto';
import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SendMessageCommand, SQSClient } from '@aws-sdk/client-sqs';
import type { EmailMessage } from './email-message.js';

const TIMEOUT_MS = 3_000;

/** Queues emails for the blog-email-jobs worker, which sends them. */
@Injectable()
export class EmailQueueService implements OnModuleDestroy {
  private readonly logger = new Logger(EmailQueueService.name);
  private readonly queueUrl?: string;
  private readonly sqs?: SQSClient;

  constructor(config: ConfigService) {
    this.queueUrl = config.get<string>('EMAIL_QUEUE_URL');
    if (this.queueUrl) {
      this.sqs = new SQSClient({
        region: config.getOrThrow<string>('AWS_REGION'),
      });
    } else {
      this.logger.warn('EMAIL_QUEUE_URL is not set: no emails will be sent');
    }
  }

  /** Never rejects: a queue outage must not undo a sign-up or a comment. */
  async publish(message: EmailMessage): Promise<void> {
    if (!this.sqs) return;
    try {
      await this.sqs.send(
        new SendMessageCommand({
          QueueUrl: this.queueUrl,
          MessageBody: JSON.stringify({ id: randomUUID(), ...message }),
        }),
        { abortSignal: AbortSignal.timeout(TIMEOUT_MS) },
      );
    } catch (error) {
      // Without the recipient or the data: they are personal, or a token.
      this.logger.error(`Could not queue ${message.type}: ${String(error)}`);
    }
  }

  onModuleDestroy() {
    this.sqs?.destroy();
  }
}
