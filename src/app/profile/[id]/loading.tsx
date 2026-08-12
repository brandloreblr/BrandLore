import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

export default function ProfileLoading() {
  return (
    <div className="container py-12 max-w-6xl mx-auto px-4 animate-pulse">
      {/* Badge Placeholder */}
      <div className="flex justify-center mb-8">
        <Badge variant="outline" className="px-4 py-1.5 bg-muted border-transparent text-transparent rounded-full shadow-sm">
          Loading role badge...
        </Badge>
      </div>

      <div className="space-y-12">
        {/* Header Placeholder */}
        <div className="flex flex-col md:flex-row gap-8 mb-12 items-start bg-card p-8 rounded-3xl shadow-sm border">
          <div className="w-32 h-32 md:w-48 md:h-48 rounded-full bg-muted shrink-0 border-4 border-background shadow-xl" />
          <div className="flex-1 w-full space-y-4">
            <div className="flex flex-col sm:flex-row justify-between gap-4">
              <div className="space-y-2">
                <div className="h-10 w-64 bg-muted rounded-md" />
                <div className="h-6 w-48 bg-muted rounded-md" />
              </div>
              <div className="h-12 w-32 bg-muted rounded-full" />
            </div>
            <div className="space-y-2 pt-4">
              <div className="h-4 w-full bg-muted rounded-md" />
              <div className="h-4 w-5/6 bg-muted rounded-md" />
              <div className="h-4 w-4/6 bg-muted rounded-md" />
            </div>
          </div>
        </div>

        {/* Content Placeholder */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-12">
          <div className="lg:col-span-2 space-y-12">
            <div className="space-y-6">
              <div className="h-8 w-48 bg-muted rounded-md" />
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {[1, 2].map((i) => (
                  <Card key={i} className="border-none bg-muted/30">
                    <div className="aspect-video bg-muted" />
                    <CardHeader className="space-y-2">
                      <div className="h-6 w-3/4 bg-muted rounded-md" />
                      <div className="h-4 w-full bg-muted rounded-md" />
                    </CardHeader>
                  </Card>
                ))}
              </div>
            </div>
          </div>
          <div className="space-y-12">
            <div className="space-y-4">
              <div className="h-6 w-32 bg-muted rounded-md" />
              <div className="flex flex-wrap gap-2">
                {[1, 2, 3, 4, 5].map((i) => (
                  <div key={i} className="h-6 w-16 bg-muted rounded-full" />
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
