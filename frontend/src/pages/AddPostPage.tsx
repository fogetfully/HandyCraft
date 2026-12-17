import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router";
import { createPost } from "../api/posts";
import type { PostCreate } from "../api/types";
import PostForm from "../components/PostForm";
import type { PostFormValues } from "../components/PostForm";

function toPostCreate(values: PostFormValues): PostCreate {
  const base = {
    ...(values.title ? { title: values.title } : {}),
    ...(values.description ? { description: values.description } : {}),
    status: values.status,
    imageIds: values.imageIds,
  };

  switch (values.type) {
    case "idea":
      return { ...base, type: "idea" };
    case "order":
      return {
        ...base,
        type: "order",
        ...(values.desiredDeadline ? { desiredDeadline: values.desiredDeadline } : {}),
        ...(values.desiredPayment !== undefined
          ? { desiredPayment: values.desiredPayment }
          : {}),
      };
    case "product":
      return {
        ...base,
        type: "product",
        ...(values.price !== undefined ? { price: values.price } : {}),
        ...(values.quantity !== undefined ? { quantity: values.quantity } : {}),
      };
  }
}

export default function AddPostPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const createMutation = useMutation({
    mutationFn: createPost,
    onSuccess: async (post) => {
      await queryClient.invalidateQueries({ queryKey: ["posts"] });
      navigate(`/posts/${post.id}`);
    },
  });

  async function submit(values: PostFormValues) {
    createMutation.reset();
    await createMutation.mutateAsync(toPostCreate(values));
  }

  return <PostForm onSubmit={submit} isSubmitting={createMutation.isPending} />;
}
