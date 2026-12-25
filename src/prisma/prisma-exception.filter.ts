import {
  ArgumentsHost,
  Catch,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { BaseExceptionFilter } from '@nestjs/core';
import { Prisma } from '../generated/prisma/client.js';

/** Answers 404 or 409 for expected database errors; the rest stay 500s. */
@Catch(Prisma.PrismaClientKnownRequestError)
export class PrismaExceptionFilter extends BaseExceptionFilter {
  catch(error: Prisma.PrismaClientKnownRequestError, host: ArgumentsHost) {
    super.catch(toHttpException(error), host);
  }
}

function toHttpException(error: Prisma.PrismaClientKnownRequestError) {
  switch (error.code) {
    case 'P2002':
      return new ConflictException(
        'A record with the same unique value already exists',
      );
    case 'P2003':
      return new ConflictException(
        'A related record is missing, or still refers to this one',
      );
    case 'P2025':
      return new NotFoundException('Record not found');
    default:
      return error;
  }
}
