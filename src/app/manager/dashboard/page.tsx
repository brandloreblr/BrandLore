import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { Users, MessageSquare, Sparkles, Building2, ChevronLeft, ChevronRight } from "lucide-react";
import ModerationQueue from "./_components/moderation-queue";

interface PageProps {
  searchParams: Promise<{
    pageFreelancers?: string;
    pageInfluencers?: string;
    pageBrands?: string;
  }>;
}

export default async function ManagerDashboard(props: PageProps) {
  const supabase = await createClient();

  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (!user || authError) redirect("/login");

  const { data: currentUser } = await supabase
    .from("users")
    .select("role")
    .eq("id", user.id)
    .single();

  if (currentUser?.role !== "manager") redirect("/dashboard");

  const searchParams = await props.searchParams;

  const pageFreelancers = Math.max(1, parseInt(searchParams.pageFreelancers || "1", 10));
  const pageInfluencers = Math.max(1, parseInt(searchParams.pageInfluencers || "1", 10));
  const pageBrands = Math.max(1, parseInt(searchParams.pageBrands || "1", 10));

  const pageSize = 25;

  // Run all fetches in parallel
  const [freelancerRes, influencerRes, brandRes, pendingMessagesRes] = await Promise.all([
    supabase
      .from("profiles")
      .select(`
        user_id,
        title,
        users (
          id,
          full_name,
          avatar_url
        )
      `)
      .range((pageFreelancers - 1) * pageSize, pageFreelancers * pageSize - 1),
    supabase
      .from("influencer_profiles")
      .select(`
        user_id,
        niches,
        users (
          id,
          full_name,
          avatar_url
        )
      `)
      .range((pageInfluencers - 1) * pageSize, pageInfluencers * pageSize - 1),
    supabase
      .from("users")
      .select("id, full_name, avatar_url")
      .in("role", ["brand", "business"])
      .range((pageBrands - 1) * pageSize, pageBrands * pageSize - 1),
    supabase
      .from("messages")
      .select("sender_id, receiver_id")
      .eq("status", "pending")
  ]);

  const freelancerProfiles = freelancerRes.data ?? [];
  const influencerProfiles = influencerRes.data ?? [];
  const brandProfiles = brandRes.data ?? [];
  const pendingMessages = pendingMessagesRes.data ?? [];

  // Helper functions to generate pagination URLs preserving other query params
  const getFreelancersUrl = (page: number) => {
    return `/manager/dashboard?pageFreelancers=${page}&pageInfluencers=${pageInfluencers}&pageBrands=${pageBrands}`;
  };

  const getInfluencersUrl = (page: number) => {
    return `/manager/dashboard?pageFreelancers=${pageFreelancers}&pageInfluencers=${page}&pageBrands=${pageBrands}`;
  };

  const getBrandsUrl = (page: number) => {
    return `/manager/dashboard?pageFreelancers=${pageFreelancers}&pageInfluencers=${pageInfluencers}&pageBrands=${page}`;
  };

  // IDs that have pending messages as sender OR receiver
  const pendingSenders = new Set((pendingMessages ?? []).map((m) => m.sender_id));
  const pendingReceivers = new Set((pendingMessages ?? []).map((m) => m.receiver_id));
  const hasPending = (id: string) => pendingSenders.has(id) || pendingReceivers.has(id);

  return (
    <div className="container max-w-5xl mx-auto py-12 px-4 space-y-12">

      {/* Moderation Queue Section */}
      <ModerationQueue />

      {/* Freelancers Section */}
      <div>
        <div className="flex items-center gap-3 mb-6">
          <Users className="w-6 h-6 text-primary" />
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Freelancers</h1>
            <p className="text-muted-foreground text-sm">All freelancers on the platform.</p>
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
          {freelancerProfiles.map((profile: any) => {
            const freelancer = profile.users;
            if (!freelancer) return null;
            const pending = hasPending(freelancer.id);
            return (
              <Card key={freelancer.id} className="hover:shadow-md transition-shadow relative">
                {pending && (
                  <span className="absolute top-3 right-3 w-3 h-3 rounded-full bg-red-500 animate-pulse border-2 border-white z-10" />
                )}
                <CardHeader className="flex flex-row items-center gap-4 border-b pb-4">
                  <div className="w-14 h-14 rounded-full bg-primary/10 overflow-hidden shrink-0 border">
                    {freelancer.avatar_url ? (
                      <img src={freelancer.avatar_url} alt={freelancer.full_name || "Avatar"} className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center font-bold text-primary text-xl">
                        {(freelancer.full_name?.[0] || "U").toUpperCase()}
                      </div>
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <CardTitle className="text-lg truncate">{freelancer.full_name || "Unknown"}</CardTitle>
                    <p className="text-sm text-muted-foreground truncate">{profile.title || "Freelancer"}</p>
                    {/* {pending && (
                      <p className="text-xs text-red-500 font-semibold mt-0.5">● Pending messages</p>
                    )} */}
                  </div>
                </CardHeader>
                <CardContent className="pt-4">
                  <Link href={`/manager/freelancer/${freelancer.id}`}>
                    <Button className="w-full" variant="outline">
                      <MessageSquare className="w-4 h-4 mr-2" />
                      Open Conversations
                    </Button>
                  </Link>
                </CardContent>
              </Card>
            );
          })}
          {freelancerProfiles.length === 0 && (
            <div className="col-span-full py-10 text-center text-muted-foreground border-2 border-dashed rounded-xl">
              No freelancers on the platform yet.
            </div>
          )}
        </div>

        {/* Pagination Controls */}
        <div className="flex items-center justify-center gap-4 mt-6">
          {pageFreelancers > 1 ? (
            <Link href={getFreelancersUrl(pageFreelancers - 1)}>
              <Button variant="outline" size="sm">
                <ChevronLeft className="w-4 h-4 mr-1" /> Previous
              </Button>
            </Link>
          ) : (
            <Button variant="outline" size="sm" disabled>
              <ChevronLeft className="w-4 h-4 mr-1" /> Previous
            </Button>
          )}
          <span className="text-sm font-medium">Page {pageFreelancers}</span>
          {freelancerProfiles.length === pageSize ? (
            <Link href={getFreelancersUrl(pageFreelancers + 1)}>
              <Button variant="outline" size="sm">
                Next <ChevronRight className="w-4 h-4 ml-1" />
              </Button>
            </Link>
          ) : (
            <Button variant="outline" size="sm" disabled>
              Next <ChevronRight className="w-4 h-4 ml-1" />
            </Button>
          )}
        </div>
      </div>

      {/* Influencers Section */}
      <div>
        <div className="flex items-center gap-3 mb-6">
          <Sparkles className="w-6 h-6 text-purple-500" />
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Influencers</h1>
            <p className="text-muted-foreground text-sm">All influencers on the platform.</p>
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
          {influencerProfiles.map((profile: any) => {
            const influencer = profile.users;
            if (!influencer) return null;
            const pending = hasPending(influencer.id);
            return (
              <Card key={influencer.id} className="hover:shadow-md transition-shadow relative">
                {pending && (
                  <span className="absolute top-3 right-3 w-3 h-3 rounded-full bg-red-500 animate-pulse border-2 border-white z-10" />
                )}
                <CardHeader className="flex flex-row items-center gap-4 border-b pb-4">
                  <div className="w-14 h-14 rounded-full bg-purple-100 overflow-hidden shrink-0 border border-purple-200">
                    {influencer.avatar_url ? (
                      <img src={influencer.avatar_url} alt={influencer.full_name || "Avatar"} className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center font-bold text-purple-600 text-xl">
                        {(influencer.full_name?.[0] || "U").toUpperCase()}
                      </div>
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <CardTitle className="text-lg truncate">{influencer.full_name || "Unknown"}</CardTitle>
                    <p className="text-sm text-muted-foreground truncate">
                      {profile.niches?.join(", ") || "Influencer"}
                    </p>
                    {/* {pending && (
                      <p className="text-xs text-red-500 font-semibold mt-0.5">● Pending messages</p>
                    )} */}
                  </div>
                </CardHeader>
                <CardContent className="pt-4">
                  <Link href={`/manager/freelancer/${influencer.id}`}>
                    <Button className="w-full border-purple-200 text-purple-700 hover:bg-purple-50" variant="outline">
                      <MessageSquare className="w-4 h-4 mr-2" />
                      Open Conversations
                    </Button>
                  </Link>
                </CardContent>
              </Card>
            );
          })}
          {influencerProfiles.length === 0 && (
            <div className="col-span-full py-10 text-center text-muted-foreground border-2 border-dashed rounded-xl">
              No influencers on the platform yet.
            </div>
          )}
        </div>

        {/* Pagination Controls */}
        <div className="flex items-center justify-center gap-4 mt-6">
          {pageInfluencers > 1 ? (
            <Link href={getInfluencersUrl(pageInfluencers - 1)}>
              <Button variant="outline" size="sm">
                <ChevronLeft className="w-4 h-4 mr-1" /> Previous
              </Button>
            </Link>
          ) : (
            <Button variant="outline" size="sm" disabled>
              <ChevronLeft className="w-4 h-4 mr-1" /> Previous
            </Button>
          )}
          <span className="text-sm font-medium">Page {pageInfluencers}</span>
          {influencerProfiles.length === pageSize ? (
            <Link href={getInfluencersUrl(pageInfluencers + 1)}>
              <Button variant="outline" size="sm">
                Next <ChevronRight className="w-4 h-4 ml-1" />
              </Button>
            </Link>
          ) : (
            <Button variant="outline" size="sm" disabled>
              Next <ChevronRight className="w-4 h-4 ml-1" />
            </Button>
          )}
        </div>
      </div>

      {/* Brands Section */}
      <div>
        <div className="flex items-center gap-3 mb-6">
          <Building2 className="w-6 h-6 text-blue-500" />
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Brands</h1>
            <p className="text-muted-foreground text-sm">All brands on the platform.</p>
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {brandProfiles.map((brand: {
            id: string;
            full_name: string | null;
            avatar_url: string | null;
          }) => {
            const pending = hasPending(brand.id);
            return (
              <Card key={brand.id} className="hover:shadow-md transition-shadow relative">
                {pending && (
                  <span className="absolute top-3 right-3 w-3 h-3 rounded-full bg-red-500 animate-pulse border-2 border-white z-10" />
                )}
                <CardHeader className="flex flex-row items-center gap-4 border-b pb-4">
                  <div className="w-14 h-14 rounded-full bg-blue-100 overflow-hidden shrink-0 border border-blue-200">
                    {brand.avatar_url ? (
                      <img src={brand.avatar_url} alt={brand.full_name || "Avatar"} className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center font-bold text-blue-600 text-xl">
                        {(brand.full_name?.[0] || "B").toUpperCase()}
                      </div>
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <CardTitle className="text-lg truncate">{brand.full_name || "Unknown"}</CardTitle>
                    <p className="text-sm text-muted-foreground">Brand</p>
                    {/* {pending && (
                      <p className="text-xs text-red-500 font-semibold mt-0.5">● Pending messages</p>
                    )} */}
                  </div>
                </CardHeader>
                <CardContent className="pt-4">
                  <Link href={`/manager/freelancer/${brand.id}`}>
                    <Button className="w-full border-blue-200 text-blue-700 hover:bg-blue-50" variant="outline">
                      <MessageSquare className="w-4 h-4 mr-2" />
                      Open Conversations
                    </Button>
                  </Link>
                </CardContent>
              </Card>
            );
          })}
          {brandProfiles.length === 0 && (
            <div className="col-span-full py-10 text-center text-muted-foreground border-2 border-dashed rounded-xl">
              No brands on the platform yet.
            </div>
          )}
        </div>

        {/* Pagination Controls */}
        <div className="flex items-center justify-center gap-4 mt-6">
          {pageBrands > 1 ? (
            <Link href={getBrandsUrl(pageBrands - 1)}>
              <Button variant="outline" size="sm">
                <ChevronLeft className="w-4 h-4 mr-1" /> Previous
              </Button>
            </Link>
          ) : (
            <Button variant="outline" size="sm" disabled>
              <ChevronLeft className="w-4 h-4 mr-1" /> Previous
            </Button>
          )}
          <span className="text-sm font-medium">Page {pageBrands}</span>
          {brandProfiles.length === pageSize ? (
            <Link href={getBrandsUrl(pageBrands + 1)}>
              <Button variant="outline" size="sm">
                Next <ChevronRight className="w-4 h-4 ml-1" />
              </Button>
            </Link>
          ) : (
            <Button variant="outline" size="sm" disabled>
              Next <ChevronRight className="w-4 h-4 ml-1" />
            </Button>
          )}
        </div>
      </div>

    </div>
  );
}

