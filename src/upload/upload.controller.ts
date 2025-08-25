// upload.controller.ts
import {
  Controller,
  Post,
  UploadedFile,
  UseInterceptors,
  BadRequestException,
  ParseFilePipe,
  MaxFileSizeValidator,
  FileTypeValidator,
  DefaultValuePipe,
  Param,
  ParseBoolPipe,
  ParseIntPipe,
  Query,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import * as multer from 'multer'; // ESM/CMC аль алинд найдвартай
import { extname } from 'path';
import { ProductService } from 'src/product/product.service';

import { Express } from 'express';

const imageMimeRegex = /^image\/(jpeg|png|gif|svg\+xml)$/;
const fileSizeLimit = 2 * 2048 * 2048; // 2MB
@Controller('upload')
export class UploadController {

  constructor(private readonly products: ProductService) { }


  @Post('image/:productId')
  @UseInterceptors(
    FileInterceptor('file', {
      storage: multer.diskStorage({
        destination: './uploads/images',
        filename: (req, file, cb) => {
          const uniqueName = Date.now() + '-' + Math.round(Math.random() * 1e9);
          cb(null, uniqueName + extname(file.originalname).toLowerCase());
        },
      }),
      fileFilter: (req, file, cb) => {
        // MIME type-аар шалгах: image/jpeg, image/png
        if (!imageMimeRegex.test(file.mimetype)) {
          return cb(new BadRequestException('Only .jpg, .jpeg, .png files are allowed!'), false);
        }
        cb(null, true);
      },
      limits: {
        fileSize: fileSizeLimit
      },
    }),
  )

  async uploadImage(
    @Param('productId') productId: string,
    // form-data нэмэлт талбарууд (сонголттой)
    @Query('alt') alt?: string,
    @Query('sortOrder', new DefaultValuePipe('0'), new ParseIntPipe()) sortOrder?: number,
    @Query('isPrimary', new DefaultValuePipe('false'), new ParseBoolPipe()) isPrimary?: boolean,
    @UploadedFile(
      new ParseFilePipe({
        validators: [
          new MaxFileSizeValidator({ maxSize: fileSizeLimit }),
        ],
      }),) file?: Express.Multer.File) {
    if (!file) throw new BadRequestException('Файл илгээгдсэнгүй');

    // DB-д ProductImage бүртгэх — ProductService.addImage ашиглана
    const record = await this.products.addImage(productId, {
      path: `/uploads/images/${file.filename}`, // таны app статик serve хийж байх ёстой
      alt,
      sortOrder,
      isPrimary,
    });

    return {
      message: 'Зураг амжилттай илгээлээ',
      file: {
        filename: file.filename,
        mimetype: file.mimetype,
        size: file.size,
        url: record.path, // DB-т хадгалсан зам
      },
      image: record, // ProductImage бичлэг
    };
  }
}
