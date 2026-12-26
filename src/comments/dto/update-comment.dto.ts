import { OmitType, PartialType } from '@nestjs/mapped-types';
import { CreateCommentDto } from './create-comment.dto.js';

export class UpdateCommentDto extends PartialType(
  OmitType(CreateCommentDto, ['postId', 'parentId'] as const),
  { skipNullProperties: false },
) {}
