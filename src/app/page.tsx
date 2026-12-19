import HomeConHeroSwarm from "@/components/HomeConHeroSwarm";
import { getLatestPosts } from "@/lib/blog-feed";

export default async function Home() {
  const [blogPostsEs, blogPostsEn] = await Promise.all([getLatestPosts("es"), getLatestPosts("en")]);
  return <HomeConHeroSwarm blogPostsEs={blogPostsEs} blogPostsEn={blogPostsEn} />;
}
