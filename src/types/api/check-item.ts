export type CheckItem = {
  id: string
  checklistId: string
  name: string
  position: number
  isChecked: boolean
  createdAt: string
  updatedAt: string | null
  createdBy: string
  updatedBy: string | null
}
