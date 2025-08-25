// src/upload/upload.module.ts
import { Module, forwardRef } from '@nestjs/common';
import { UploadController } from './upload.controller';
import { ProductModule } from '../product/product.module';

@Module({
  imports: [
    // ProductService-ийг ашиглахын тулд ProductModule-ийг импортолно
    // Хэрэв ProductModule мөн UploadModule-ийг импортолдог бол forwardRef ашиглана:
    forwardRef(() => ProductModule),
  ],
  controllers: [UploadController],
})
export class UploadModule {}
