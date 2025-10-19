import { IsArray, IsBoolean, IsOptional, IsString, IsUrl } from 'class-validator';

export class CreateEndpointDto {
  @IsUrl({ require_tld: false, require_protocol: true, protocols: ['http', 'https'] })
  url!: string;

  @IsString()
  secret!: string;

  @IsArray()
  @IsString({ each: true })
  subscribedEvents!: string[];

  @IsOptional()
  @IsBoolean()
  enabled?: boolean;
}


