export type AttachmentTile
  = | { kind: "file", id: string, name: string, fileName: string, bytes: number, image: boolean }
    | { kind: "link", id: string, name: string, url: string }
