import { NextResponse } from "next/server";
import { publishPolicyVersion } from "@/lib/policy/admin-policy";
import { policyError, requirePolicyAdminApi } from "@/lib/policy/api";
import { lifecycleNotesSchema } from "@/lib/policy/schemas";
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) { const auth = await requirePolicyAdminApi("policy-publish"); if (!auth.session) return auth.response!; const parsed = lifecycleNotesSchema.safeParse(await request.json().catch(() => ({}))); if (!parsed.success) return NextResponse.json({ error: "Add valid publishing notes." }, { status: 400 }); try { const { id } = await params; const version = await publishPolicyVersion(auth.session, id, parsed.data.notes); return NextResponse.json({ version, message: "Policy version published. Existing submitted applications continue using their submitted version." }); } catch (error) { return policyError(error); } }
