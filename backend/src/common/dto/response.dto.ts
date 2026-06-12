import { ApiProperty } from '@nestjs/swagger';

export class ResponseMeta {
  @ApiProperty({ description: 'Request ID (UUID)', example: '550e8400-e29b-41d4-a716-446655440000' })
  request_id!: string;

  @ApiProperty({ description: 'Response timestamp (ISO 8601)', example: '2026-06-03T17:33:25.583317Z' })
  timestamp!: string;

  @ApiProperty({ description: 'API version', example: 'v1' })
  api_version!: string;

  @ApiProperty({ type: Number, description: 'Current page (1-indexed)', required: false, nullable: true })
  page?: number | null;

  @ApiProperty({ type: Number, description: 'Items per page', required: false, nullable: true })
  page_size?: number | null;

  @ApiProperty({ type: Number, description: 'Total item count', required: false, nullable: true })
  total?: number | null;

  @ApiProperty({ type: Number, description: 'Total page count', required: false, nullable: true })
  total_pages?: number | null;
}

export class ResponseModel<T = unknown> {
  @ApiProperty({ description: 'Business status code (0000 = success)', example: '0000' })
  code!: string;

  @ApiProperty({ description: 'Human readable message', example: 'success' })
  message!: string;

  @ApiProperty({ description: 'Response data', nullable: true })
  data!: T | null;

  @ApiProperty({ description: 'Response metadata', type: ResponseMeta })
  meta!: ResponseMeta;
}
