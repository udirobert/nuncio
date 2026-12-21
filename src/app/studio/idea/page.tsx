import { Suspense } from "react";
import { Header } from "@/components/header";
import { LottieIcon } from "@/components/lottie-icon";
import IdeaStudio from "./idea-studio";

export const metadata = {
  title: "Idea studio — nuncio",
  description: "Turn a passage you read and your own take into a reply worth sending.",
};

export default function IdeaStudioPage() {
  return (
    <>
      <Header />
      <Suspense
        fallback={
          <div className="flex-1 flex items-center justify-center pt-28">
            <LottieIcon name="spinner" className="w-10 h-10" />
          </div>
        }
      >
        <IdeaStudio />
      </Suspense>
    </>
  );
}
