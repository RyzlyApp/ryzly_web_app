export const ENDPOINTS = {
  chats: {
    chat: "/chat",
    get_work_experience_chats: "/chat/work-experience",
    create_work_experience_one_to_one_chat: "/chat/work-experience",
    get_chat_by_id: (id: string) => `/chat/${id}`,
    get_chat_by_challenge_id: (challengeId: string) =>
      `/chat/challenge/${challengeId}`,
    get_chat_by_type_id: (typeId: string, chatType: string) =>
      `/chat/${typeId}/${chatType}`,
    delete_chat_message: (messageId: string) => `/chat/message/${messageId}`,
    get_chat_messages: (chatId: string) => `/chat/${chatId}/messages/`,
    send_message: "/chat/message",
    delete_chat: (chatId: string) => `/chat/${chatId}`,
  },
  payment: {
    create_order: "/payment/order",
    create_order_organisation: (typeId: string) => `/payment/organization/${typeId}`,
    verify_payment: "/payment/verify",
    payment_list: "/payment/list",
    get_payment_by_typeid: (typeId: string) => `/payment/by-type/${typeId}`,
  },
  wallet: {
    get_wallet: "/wallet",
    get_escrow: "/wallet/escrow/unpaid",
    get_paystack_bank_list: "/wallet/banks",
    create_bank: "/wallet/banks",
    create_organisation_bank: (id: string) => `/wallet/organization/${id}/banks`,
    get_user_accounts: "/wallet/banks/accounts",
    get_account_by_organisation_bank: (id: string) => `/wallet/organization/${id}/banks/accounts`,
    get_account_by_id: (id: string) => `/wallet/banks/${id}`,
    get_account_by_organisation_id: (id: string) => `/wallet/organization/${id}`,
    edit_account: (id: string) => `/wallet/banks/${id}`,
    delete_account: (id: string) => `/wallet/banks/${id}`,
    set_account_as_default: (id: string) => `/wallet/banks/${id}/default`,
    set_account_as_default_organisation: (id: string, organizationId: string) => `/wallet/organization/${organizationId}/banks/${id}/default`,
    edit_organisation_account: (id: string, organizationId: string) => `/wallet/organization/${organizationId}/banks/${id}`,
  },
  payout: {
    create_payout: '/payout',
    create_organisation_payout: (id: string) => `/payout/organization/${id}`,
  },
  fileUploads: {
    upload_file: "/upload/file",
    upload_files: "/upload/files",
    get_signed_url: (key: string) =>
      `/upload/signed-url/${encodeURIComponent(key)}`,
  },
  workExperience: {
    get_participants: (id: string) => `/work-experience/${id}/participants`,
  },
  notification: {
    get: "/notifications/user/unread",
    markAsRead: "/notifications/user/read",
    'unread-count': "/notifications/user/unread-count",
  },
};
