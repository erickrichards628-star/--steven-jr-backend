import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';

@Injectable()
export class CatalogRepository {
  constructor(private readonly prisma: PrismaService) {}

  findProducts(args: Prisma.ProductFindManyArgs) {
    return this.prisma.product.findMany(args);
  }

  countProducts(where: Prisma.ProductWhereInput) {
    return this.prisma.product.count({ where });
  }

  findProduct(args: Prisma.ProductFindFirstArgs) {
    return this.prisma.product.findFirst(args);
  }

  createProduct(args: Prisma.ProductCreateArgs) {
    return this.prisma.product.create(args);
  }
}
