
import TaskList from "../components/PostList";
import type { FeedPage } from "../api/posts";

type PostsPageProps = {
    response: FeedPage | null;
};

export default function PostsPage({ response }: PostsPageProps) {
    return (
        <div>
            <div className="main">
                {response ? <TaskList posts={response.items} /> : <h2>...</h2>}
            </div>
        </div>
    )
}