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
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import * as multer from 'multer'; // ESM/CMC аль алинд найдвартай
import { extname } from 'path';

const imageMimeRegex = /^image\/(jpeg|png|gif|svg\+xml)$/;
const fileSizeLimit = 2 * 2048 * 2048; // 2MB
@Controller('upload')
export class UploadController {

  @Post('image')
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
    @UploadedFile(
      new ParseFilePipe({
        validators: [
          new MaxFileSizeValidator({ maxSize: fileSizeLimit }),
        ],
      }),
    )
    file: Express.Multer.File,
  ) {
    if (!file) throw new BadRequestException('No file uploaded');
    return {
      message: 'Image uploaded successfully!',
      filename: file.filename,
      path: `/uploads/images/${file.filename}`,
    };
  }
}
