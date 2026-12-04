"use client"

import { createContext, useContext, type ReactNode } from "react"
import {
  createCrew,
  joinCrewByCode,
  leaveCrew,
  regenerateInvite,
  removeMember,
  renameCrew,
} from "@/app/teams/actions"
import {
  createCrew as crownCreateCrew,
  joinCrewByCode as crownJoinCrewByCode,
  leaveCrew as crownLeaveCrew,
  regenerateInvite as crownRegenerateInvite,
  removeMember as crownRemoveMember,
  renameCrew as crownRenameCrew,
} from "@/app/next-hunt/team/actions"
import { CROWN_JOIN_PATH, CROWN_TEAM_PATH } from "@/lib/crown-team"
import { NEXT_HUNT_PATH } from "@/lib/next-hunt"

const pythea = { createCrew, joinCrewByCode, leaveCrew, regenerateInvite, removeMember, renameCrew }
const crown = {
  createCrew: crownCreateCrew,
  joinCrewByCode: crownJoinCrewByCode,
  leaveCrew: crownLeaveCrew,
  regenerateInvite: crownRegenerateInvite,
  removeMember: crownRemoveMember,
  renameCrew: crownRenameCrew,
}

export type CrewHunt = "pythea" | "crown"

/** Each hunt has its own crews: the same team screens, pointed at that hunt's actions and paths. */
const APIS = {
  pythea: {
    hunt: "pythea" as CrewHunt,
    actions: pythea,
    teamPath: "/teams",
    joinPath: "/teams/join",
    homePath: "/journal",
  },
  crown: {
    hunt: "crown" as CrewHunt,
    actions: crown,
    teamPath: CROWN_TEAM_PATH,
    joinPath: CROWN_JOIN_PATH,
    homePath: NEXT_HUNT_PATH,
  },
}

const CrewApiContext = createContext(APIS.pythea)

export function CrewApiProvider({ hunt, children }: { hunt: CrewHunt; children: ReactNode }) {
  return <CrewApiContext.Provider value={APIS[hunt]}>{children}</CrewApiContext.Provider>
}

export function useCrewApi() {
  return useContext(CrewApiContext)
}
