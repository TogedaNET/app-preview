// Photos served back through our own origin. One function per route; safe for client components.
import { callBlob, q } from "./core";

export const mediaApi = {
  /**
   * The photo's bytes, same-origin, so they can be saved as a file or drawn onto a canvas.
   * `download` sets the attachment header; the caller still turns the blob into a click.
   */
  photo: (url: string, { download = false }: { download?: boolean } = {}) =>
    callBlob(`/api/media/photo?url=${q(url)}${download ? "&download=1" : ""}`),
};
