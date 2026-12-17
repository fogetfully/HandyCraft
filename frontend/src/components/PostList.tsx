import type { Post } from "../api/types";
import PostCard from "./PostCard";
import "./PostList.css";

type PostListProps = {
  posts: Post[];
  interactive?: boolean;
};

export default function PostList({
  posts,
  interactive = true,
}: PostListProps) {
  return (
    <div className="post-list">
      {posts.map((post) => (
        <PostCard
          key={post.id}
          post={post}
          interactive={interactive}
        />
      ))}
    </div>
  );
}
