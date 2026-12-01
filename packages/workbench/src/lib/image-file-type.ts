// A picked, pasted or dropped file whose declared type is missing or generic (a Finder copy pastes as
// `application/octet-stream`, some clipboards strip the type) is labelled by its first bytes, as the media service
// labels what it stores (each product's docs/specs/009-elements/images.md "Server-side enforcement"): a real PNG,
// JPEG, GIF or WebP goes through as that type, anything else keeps its type and each editor's own check refuses it.
// Only the first 16 bytes are read, and only for a file the upload could take (`maxBytes`).

import {
  ACCEPTED_IMAGE_TYPES,
  type AcceptedImageType,
} from '@liveworkspace/api-schema/image-limits';
import { sniffImageType } from '@liveworkspace/api-schema/image-sniff';

export async function withSniffedImageType(file: File, maxBytes: number): Promise<File> {
  if (ACCEPTED_IMAGE_TYPES.includes(file.type as AcceptedImageType)) return file;
  if (file.size === 0 || file.size > maxBytes) return file;
  const head = new Uint8Array(await file.slice(0, 16).arrayBuffer());
  const sniffed = sniffImageType(head);
  return sniffed
    ? new File([file], file.name, { type: sniffed, lastModified: file.lastModified })
    : file;
}
