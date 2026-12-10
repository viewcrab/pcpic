export interface PersonRecord {
  id: string
  name: string
  description: string
  avatarUrl: string
  faceCount: number
  createdAt: number
}

export interface EnrollPersonInput {
  name: string
  description?: string
  image: Uint8Array
}
