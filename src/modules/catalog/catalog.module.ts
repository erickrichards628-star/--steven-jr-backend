import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { CatalogController } from './catalog.controller';
import { CatalogService } from './catalog.service';
import { CatalogRepository } from './catalog.repository';

@Module({ imports: [AuthModule], controllers: [CatalogController], providers: [CatalogService, CatalogRepository], exports: [CatalogService, CatalogRepository] })
export class CatalogModule {}
