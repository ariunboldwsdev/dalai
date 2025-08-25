import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { UploadModule } from './upload/upload.module';
import { ProductModule } from './product/product.module';
import { PrismaModule } from 'prisma/prisma.module';

@Module({
  imports: [ProductModule, PrismaModule, UploadModule],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
