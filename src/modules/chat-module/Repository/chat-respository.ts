import { BaseRepository } from "@/dal";
import { RepositoryPayload } from "@/modules/general/Repository-payload";
import {
  CreateChatDto,
  CreateWorkExperienceOneToOneChatDto,
} from "../dto/Create-chat-dto";
import { ENDPOINTS } from "@/modules/general/endpoints";
import { CreateChatMessageDto } from "../dto/create-message-dto";
import { GeneralResponse } from "@/modules/general/General-response";
import { ChatModel } from "../models/Chat-model";
import { MessageModel } from "../models/Message-model";

export class ChatRepository extends BaseRepository {
  private baseEndpoint = ENDPOINTS.chats;
  private fileUploadEndpoint = ENDPOINTS.fileUploads;

  // export all http methods from the swagger documentation

  public async createChat(
    payload: RepositoryPayload<CreateChatDto, {}>
  ): Promise<GeneralResponse<Record<string, unknown>>> {
    const response = await this.httpClient.post(
      this.baseEndpoint.chat,
      payload.body
    );
    return response.data as GeneralResponse<Record<string, unknown>>;
  }

  public async getUserChats(): Promise<
    GeneralResponse<Record<string, unknown>>
  > {
    const response = await this.httpClient.get(this.baseEndpoint.chat);
    return response.data as GeneralResponse<Record<string, unknown>>;
  }

  public async getWorkExperienceChats(
    payload: RepositoryPayload<
      null,
      {
        page?: number;
        limit?: number;
        workExperienceId?: string;
        chatType?: string;
      }
    >
  ): Promise<GeneralResponse<ChatModel[]>> {
    const response = await this.httpClient.get(
      this.baseEndpoint.get_work_experience_chats,
      {
        params: payload?.params,
      }
    );
    return response.data as GeneralResponse<ChatModel[]>;
  }

  public async createWorkExperienceOneToOneChat(
    payload: RepositoryPayload<
      CreateWorkExperienceOneToOneChatDto,
      Record<string, never>
    >
  ): Promise<GeneralResponse<ChatModel>> {
    const response = await this.httpClient.post(
      this.baseEndpoint.create_work_experience_one_to_one_chat,
      payload.body
    );
    return response.data as GeneralResponse<ChatModel>;
  }

  public async getWorkExperienceParticipants(
    payload: RepositoryPayload<null, { id: string }>
  ): Promise<GeneralResponse<Record<string, unknown>[]>> {
    const response = await this.httpClient.get(
      ENDPOINTS.workExperience.get_participants(payload?.params?.id as string)
    );
    return response.data as GeneralResponse<Record<string, unknown>[]>;
  }

  public async getChatByTypeId(
    payload: RepositoryPayload<null, { typeId: string; chatType: string }>
  ): Promise<GeneralResponse<ChatModel>> {
    const response = await this.httpClient.get(
      this.baseEndpoint.get_chat_by_type_id(
        payload?.params?.typeId as string,
        payload?.params?.chatType as string
      )
    );
    return response.data as GeneralResponse<ChatModel>;
  }

  public async getChatById(
    payload: RepositoryPayload<null, { id: string }>
  ): Promise<GeneralResponse<ChatModel>> {
    const response = await this.httpClient.get(
      this.baseEndpoint.get_chat_by_id(payload?.params?.id as string)
    );
    return response.data as GeneralResponse<ChatModel>;
  }

  public async getChatMessages(
    payload: RepositoryPayload<
      null,
      { chatId: string; page?: number; limit?: number }
    >
  ): Promise<GeneralResponse<MessageModel[]>> {
    const response = await this.httpClient.get(
      this.baseEndpoint.get_chat_messages(payload?.params?.chatId as string),
      {
        params: {
          page: payload?.params?.page,
          limit: payload?.params?.limit,
        },
      }
    );
    return response.data as GeneralResponse<MessageModel[]>;
  }

  public async getChatByChallengeId(
    payload: RepositoryPayload<null, { challengeId: string }>
  ): Promise<GeneralResponse<ChatModel>> {
    const response = await this.httpClient.get(
      this.baseEndpoint.get_chat_by_challenge_id(
        payload?.params?.challengeId as string
      )
    );
    return response.data as GeneralResponse<ChatModel>;
  }

  public async sendMessage(
    payload: RepositoryPayload<CreateChatMessageDto, { chatId: string }>
  ) {
    return this.httpClient.post(
      this.baseEndpoint.send_message,
      payload.body
    );
  }

  public async deleteMessage(
    payload: RepositoryPayload<null, { messageId: string }>
  ): Promise<GeneralResponse<Record<string, unknown>>> {
    const response = await this.httpClient.delete(
      this.baseEndpoint.delete_chat_message(
        payload?.params?.messageId as string
      )
    );
    return response.data as GeneralResponse<Record<string, unknown>>;
  }

  public async deleteChat(
    payload: RepositoryPayload<null, { messageId: string }>
  ): Promise<GeneralResponse<Record<string, unknown>>> {
    const response = await this.httpClient.delete(
      this.baseEndpoint.delete_chat_message(
        payload?.params?.messageId as string
      )
    );
    return response.data as GeneralResponse<Record<string, unknown>>;
  }

  public async uploadImage(payload: RepositoryPayload<FormData, {}>) {
    const response = await this.httpClient.post(
      this.fileUploadEndpoint.upload_file,
      payload.body,
      {
        headers: {
          "Content-Type": "multipart/form-data",
        },
      }
    );

    return response.data as GeneralResponse<{ url: string }>;
  }

  public async uploadFiles(
    payload: RepositoryPayload<FormData, Record<string, never>>
  ): Promise<GeneralResponse<string[]>> {
    const response = await this.httpClient.post(
      this.fileUploadEndpoint.upload_files,
      payload.body,
      {
        headers: {
          "Content-Type": "multipart/form-data",
        },
      }
    );

    return response.data as GeneralResponse<string[]>;
  }
}

// export as a singleton
export default new ChatRepository();
