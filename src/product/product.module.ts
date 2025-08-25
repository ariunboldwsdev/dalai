// src/product/product.module.ts
import { Module } from '@nestjs/common';
import { ProductService } from './product.service';
import { ProductController } from './product.controller';
import { PrismaModule } from 'prisma/prisma.module';

@Module({
  imports: [PrismaModule],     // ✅ modules ONLY
  providers: [ProductService], // ✅ services/providers
  controllers: [ProductController],
  exports: [ProductService],   // ✅ бусад модульд хэрэглэх бол export
})
export class ProductModule {}
