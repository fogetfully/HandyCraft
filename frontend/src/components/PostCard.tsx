import type { Post } from "../api/types"
import { Link } from "react-router";
import "./PostCard.css";

type PostCardProps = {
    post: Post;
    interactive?: boolean;
};

const typeLabels = {
    idea: "Идея",
    order: "Заказ",
    product: "Товар",
} as const;

export default function PostCard({ post, interactive = true }: PostCardProps) {
    const image = post.images[0];

    const card = (
            <article className={`post-card ${post.type}`}>
                {image ? (
                    <div className="post-card__image-wrap">
                        <img
                            className="post-card__image"
                            src={image.url}
                            alt={post.title}
                            style={image.width && image.height ? { aspectRatio: `${image.width} / ${image.height}` } : undefined}
                            loading="lazy"
                        />
                        <span className="post-card__type">{typeLabels[post.type]}</span>
                    </div>
                ) : (
                    <div className="post-card__empty-header">
                        <span className="post-card__type">{typeLabels[post.type]}</span>
                    </div>
                )}
                <div className="post-card__content">
                    <h2>{post.title}</h2>
                    {post.description && <p className="post-card__description">{post.description}</p>}
                    {post.type === "product" && post.price != null && (
                        <p className="post-card__price">{post.price.toLocaleString("ru-RU")} ₽</p>
                    )}
                    {post.type === "order" && post.desiredPayment != null && (
                        <p className="post-card__price">Бюджет: {post.desiredPayment.toLocaleString("ru-RU")} ₽</p>
                    )}
                    <div className="post-card__stats">
                        <div className="post-card__counts">
                            <span className="post-card__stat" aria-label={`${post.likesCount} лайков`}>
                                <svg viewBox="0 0 24 24" aria-hidden="true">
                                    <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78Z" />
                                </svg>
                                <span>{post.likesCount}</span>
                            </span>
                            <span className="post-card__stat" aria-label={`${post.commentsCount} комментариев`}>
                                <svg viewBox="0 0 24 24" aria-hidden="true">
                                    <path d="M21 11.5a8.5 8.5 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.5 8.5 0 0 1-3.8-.9L3 21l1.9-5.7a8.5 8.5 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.5 8.5 0 0 1 3.8-.9h.5a8.5 8.5 0 0 1 8 8v.5Z" />
                                </svg>
                                <span>{post.commentsCount}</span>
                            </span>
                        </div>
                        <span className="post-card__author" title={post.author.name}>
                            {post.author.name}
                        </span>
                    </div>
                </div>
            </article>
    );

    if (!interactive) {
        return <div className="post-card-link">{card}</div>;
    }

    return (
        <Link className="post-card-link" to={`/posts/${post.id}`}>
            {card}
        </Link>
    );
}
