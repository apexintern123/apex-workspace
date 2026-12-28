import { NextResponse } from "next/server";
import { handle } from "@/lib/api/http";
import { quizSchema } from "@/modules/onboarding/schema";
import { requirePendingApi, submitQuiz } from "@/modules/onboarding/server/service";

export function POST(req: Request) {
  return handle(async () => {
    const me = await requirePendingApi();
    const { answers } = quizSchema.parse(await req.json());
    return NextResponse.json(await submitQuiz(me.uid, answers));
  });
}
