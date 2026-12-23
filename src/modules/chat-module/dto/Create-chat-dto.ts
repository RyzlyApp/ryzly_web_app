export enum CHAT_TYPE {
  ONE_TO_ONE = 'ONE_TO_ONE',
  CHALLENGE = 'CHALLENGE',
  GROUP = 'GROUP',
  COMMUNITY = 'COMMUNITY',
  WORK_EXPERIENCE = 'WORK_EXPERIENCE',
}

export interface CreateChatDto {
  chatType: CHAT_TYPE;
  typeId: string;
  participantIds?: string[];
  challengeId?: string;
}

export interface CreateWorkExperienceOneToOneChatDto {
  chatType: CHAT_TYPE.ONE_TO_ONE;
  typeId: string;
  participantIds: string[];
  workExperienceId: string;
}
