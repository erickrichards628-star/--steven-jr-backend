import { BadRequestException, Injectable, PipeTransform } from '@nestjs/common';

@Injectable()
export class ParseIdPipe implements PipeTransform<string, string> {
  transform(value: string): string {
    if (!value?.trim()) throw new BadRequestException('A resource id is required');
    return value.trim();
  }
}
