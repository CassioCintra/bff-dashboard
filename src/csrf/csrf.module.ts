import { Module } from '@nestjs/common';
import { CookiesModule } from '../cookies/cookies.module.js';
import { CsrfService } from './csrf.service.js';

@Module({
  imports: [CookiesModule],
  providers: [CsrfService],
  exports: [CsrfService],
})
export class CsrfModule {}
