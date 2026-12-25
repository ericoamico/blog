import {
  IsBoolean,
  IsString,
  Length,
  Matches,
  MaxLength,
  MinLength,
  ValidateIf,
} from 'class-validator';

// Unlike @IsOptional(), still rejects null.
const MayBeOmitted = () => ValidateIf((_, value) => value !== undefined);

export class CreatePostDto {
  @IsString()
  @Length(1, 200)
  title: string;

  /** Made from the title when left out. */
  @MayBeOmitted()
  @MaxLength(200)
  @Matches(/^[a-z0-9]+(-[a-z0-9]+)*$/, {
    message: 'slug must be lowercase words separated by hyphens',
  })
  slug?: string;

  @IsString()
  @MinLength(1)
  content: string;

  @MayBeOmitted()
  @IsBoolean()
  published?: boolean;
}
