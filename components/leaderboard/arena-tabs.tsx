"use client";

import { LabTable, RankingTable, summariseLabs } from "@/components/leaderboard/ranking-table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { Arena } from "@/lib/arena/leaderboard";
import type { Row } from "@/lib/arena/snapshots";

/**
 * The Models / Labs switch above the ranking. Both panels are rendered and
 * Radix shows one at a time, so the content is in the HTML for search engines
 * and for anyone without JavaScript.
 */
export function ArenaTabs({ arena, rows, labelledBy }: { arena: Arena; rows: Row[]; labelledBy: string }) {
  const labs = summariseLabs(rows);

  return (
    <Tabs defaultValue="models" className="gap-4">
      <TabsList variant="line">
        <TabsTrigger value="models">Models</TabsTrigger>
        <TabsTrigger value="labs">Labs</TabsTrigger>
      </TabsList>
      <TabsContent value="models">
        <RankingTable
          arena={arena}
          rows={rows}
          labelledBy={labelledBy}
          caption={`${arena.title} ranking, top ${rows.length} models by ${arena.scoreLabel.toLowerCase()}.`}
        />
      </TabsContent>
      <TabsContent value="labs">
        <LabTable
          labs={labs}
          labelledBy={labelledBy}
          caption={`Labs behind the top ${rows.length} models in ${arena.title}, by best score.`}
        />
      </TabsContent>
    </Tabs>
  );
}
