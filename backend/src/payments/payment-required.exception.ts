// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { HttpException, HttpStatus } from '@nestjs/common';

// Day 5: a custom exception for "the money did not go through": the card
// was declined, or the wallet balance is too low. Nest has no built-in
// class for 402, so we extend HttpException; the global AllExceptionsFilter
// turns it into the usual { statusCode: 402, message, path, timestamp }.
export class PaymentRequiredException extends HttpException {
  constructor(message: string) {
    super(message, HttpStatus.PAYMENT_REQUIRED);
  }
}
