import {
  IsInt,
  IsOptional,
  IsPositive,
  IsString,
  Length,
} from 'class-validator';

export class CreateCommentDto {
  @IsString()
  @Length(1, 5000)
  content: string;

  @IsInt()
  @IsPositive()
  postId: number;

  /** The comment being answered, on the same post. */
  @IsOptional()
  @IsInt()
  @IsPositive()
  parentId?: number | null;
}
