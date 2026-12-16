export type CursorParams = {
  cursor?: string;
  limit?: number;
};

export type Page<T> = {
  items: T[];
  nextCursor: string | null;
};

export type Image = {
  id: number;
  url: string;
  width?: number;
  height?: number;
};

export type UserBrief = {
  id: number;
  name: string;
  avatar?: Image | null;
  city?: string | null;
};

export type Author = UserBrief;

export type Sex = "male" | "female";
export type Role = "user" | "admin";

export type User = UserBrief & {
  about?: string | null;
  city?: string | null;
  sex?: Sex | null;
  role: Role;
  createdAt: string;
};

export type Me = User & {
  email: string;
};

export type UserUpdate = {
  name?: string;
  about?: string | null;
  city?: string | null;
  sex?: Sex | null;
  avatarId?: number | null;
};

export type RegisterRequest = {
  email: string;
  password: string;
  name: string;
};

export type LoginRequest = {
  email: string;
  password: string;
};

export type AuthResponse = {
  accessToken: string;
  expiresIn: number;
  user: Me;
};

export type PostType = "idea" | "order" | "product";
export type PostStatus = "draft" | "active" | "archived";

type PostBase = {
  id: number;
  type: PostType;
  author: UserBrief;
  title: string;
  description?: string | null;
  images: Image[];
  status: PostStatus;
  likesCount: number;
  commentsCount: number;
  likedByMe?: boolean;
  bookmarkedByMe?: boolean;
  createdAt: string;
  updatedAt?: string | null;
};

export type IdeaPost = PostBase & {
  type: "idea";
};

export type OrderPost = PostBase & {
  type: "order";
  desiredDeadline?: string | null;
  desiredPayment?: number | null;
};

export type ProductPost = PostBase & {
  type: "product";
  price?: number | null;
  quantity: number;
  inStock: boolean;
};

export type Post = IdeaPost | OrderPost | ProductPost;

type PostCreateBase = {
  status?: "draft" | "active";
  title?: string;
  description?: string;
  imageIds?: number[];
};

export type PostCreate =
  | (PostCreateBase & { type: "idea" })
  | (PostCreateBase & {
      type: "order";
      desiredDeadline?: string;
      desiredPayment?: number;
    })
  | (PostCreateBase & {
      type: "product";
      price?: number;
      quantity?: number;
    });

export type PostUpdate = {
  status?: PostStatus;
  title?: string;
  description?: string | null;
  imageIds?: number[];
  desiredDeadline?: string | null;
  desiredPayment?: number | null;
  price?: number | null;
  quantity?: number;
};

export type LikeState = {
  likedByMe: boolean;
  likesCount: number;
};

export type Comment = {
  id: number;
  postId: number;
  parentId: number | null;
  author: UserBrief | null;
  content: string | null;
  isDeleted: boolean;
  repliesCount: number;
  createdAt: string;
  updatedAt: string | null;
};

export type CommentCreate = {
  content: string;
  parentId?: number | null;
};

export type DialogRole = "master" | "customer" | "buyer" | "seller";

export type DialogPostRef = {
  id: number;
  type: "order" | "product";
  title: string;
};

export type Completion = {
  confirmedByMe: boolean;
  confirmedByPeer: boolean;
  completed: boolean;
};

export type MessageCreate = {
  content?: string;
  imageIds?: number[];
};

export type Message = {
  id: number;
  dialogId: number;
  sender: UserBrief;
  content: string | null;
  images: Image[];
  isRead: boolean;
  createdAt: string;
};

export type Dialog = {
  id: number;
  post: DialogPostRef;
  peer: UserBrief;
  myRole: DialogRole;
  lastMessage: Message | null;
  unreadCount: number;
  completion: Completion;
  createdAt: string;
  lastActivityAt: string;
};

export type Review = {
  id: number;
  author: UserBrief;
  subjectId: number;
  postId: number | null;
  postTitle: string;
  content: string;
  createdAt: string;
  updatedAt: string | null;
};

export type Problem = {
  type?: string;
  title: string;
  status: number;
  detail?: string;
  code?: string;
  errors?: Array<{ field: string; message: string }>;
};

export type MessageCreatedEvent = {
  dialogId: number;
  message: Message;
  unreadCount: number;
};

export type MessagesReadEvent = {
  dialogId: number;
  readerId: number;
  upToMessageId: number;
};

export type DialogCreatedEvent = { dialog: Dialog };
export type DialogUpdatedEvent = { dialog: Dialog };
export type DialogDeletedEvent = { dialogId: number };

export type RealtimeEvent =
  | { id?: string; type: "message.created"; data: MessageCreatedEvent }
  | { id?: string; type: "messages.read"; data: MessagesReadEvent }
  | { id?: string; type: "dialog.created"; data: DialogCreatedEvent }
  | { id?: string; type: "dialog.updated"; data: DialogUpdatedEvent }
  | { id?: string; type: "dialog.deleted"; data: DialogDeletedEvent };
