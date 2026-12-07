export type BoardRole = "Admin" | "Normal" | "Observer"

/** A board role, or `None` for someone who reads the board without being on it. */
export type Role = BoardRole | "None"

type MemberStatus = "Active" | "Invited"

type MemberUser = {
  id: string
  username: string
  firstName: string
  lastName: string
  profilePictureUrl: string | null
}

export type BoardMember = {
  user: MemberUser
  role: BoardRole
  status: MemberStatus
  isGuest: boolean
}
