import { IsInt, IsPositive, IsString, Length } from 'class-validator';

export class CreateCommentDto {
  @IsString()
  @Length(1, 5000)
  content: string;

  @IsInt()
  @IsPositive()
  postId: number;
}
