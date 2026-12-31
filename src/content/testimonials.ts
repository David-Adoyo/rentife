/**
 * Customer testimonials. Only real, permission-given quotes go here: never invent names, quotes or figures.
 * The homepage shows this section as soon as the list has entries.
 */
export type Testimonial = {
  quote: string;
  name: string;           // as the customer wants it shown
  role: string;           // e.g. "Landlord, 24 units"
  organisation?: string;  // only if they agreed to be named
  photo?: string;         // a photo or logo they supplied, in /public/customers
  benefit?: string;       // the specific benefit, in their words or from their own records
  permission: string;     // how and when written permission was given (kept for the record, not shown)
};

export const testimonials: Testimonial[] = [];
