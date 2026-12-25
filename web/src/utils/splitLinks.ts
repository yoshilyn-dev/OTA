const LINK = /(https?:\/\/[^\s"'<>()[\]]*[^\s"'<>()[\].,;:!?])/;

/** Every second piece is a link. */
export const splitLinks = (text: string): string[] => text.split(LINK);
