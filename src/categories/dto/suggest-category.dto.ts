import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class SuggestCategoryDto {
    @IsString()
    @IsNotEmpty()
    @MaxLength(255)
    title: string;
}
