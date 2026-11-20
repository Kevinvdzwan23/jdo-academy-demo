'use client';

import { useMemo, useState } from 'react';
import { Bar, BarChart, CartesianGrid, Rectangle, XAxis, YAxis, type BarShapeProps } from 'recharts';
import { BarChart3, Globe2, Lightbulb, MessageCircle } from 'lucide-react';
import { ChartContainer } from '@/components/ui/chart';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { exampleQuestionConversations, getQuestionInsights, type QuestionTopicId } from '@/lib/question-insights';
import type { Conversation } from '@/lib/demo';

export function QuestionInsights({ conversations, onOpenChat }: { conversations: Conversation[]; onOpenChat: () => void }) {
  const [mode, setMode] = useState('session');
  const [selected, setSelected] = useState<QuestionTopicId | null>(null);
  const insights = useMemo(() => getQuestionInsights(mode === 'example' ? exampleQuestionConversations : conversations), [conversations, mode]);
  const active = insights.topics.find(topic => topic.id === selected) ?? insights.topics[0];
  const maxCount = Math.max(1, ...insights.topics.map(topic => topic.count));

  return <section className="question-insights" aria-labelledby="question-insights-title">
    <header className="insights-header">
      <div className="insights-heading">
        <span className="insights-icon"><BarChart3 size={22} /></span>
        <div><h2 id="question-insights-title">Waar gaan de vragen over?</h2><p>Ontdek welke informatie op de website meer uitleg nodig heeft.</p></div>
      </div>
      <Tabs value={mode} onValueChange={value => { setMode(value); setSelected(null); }} className="insights-tabs">
        <TabsList aria-label="Gegevens voor de vragengrafiek">
          <TabsTrigger value="session">Gesprekken</TabsTrigger>
          <TabsTrigger value="example">Voorbeeld</TabsTrigger>
        </TabsList>
      </Tabs>
    </header>

    {!active ? <div className="insights-empty">
      <div><h3>Nog geen klantvragen om te vergelijken</h3><p>Stel een vraag in de klantchat. Vragen uit alle gesprekken verschijnen hier automatisch.</p></div>
      <div className="insights-empty-actions"><button className="button primary" onClick={onOpenChat}><MessageCircle size={16} />Stel een vraag</button><button className="button secondary" onClick={() => setMode('example')}>Bekijk voorbeeldgrafiek</button></div>
    </div> : <>
      <div className="insights-context">
        <div><strong>{insights.questionCount}</strong><span>vraagberichten uit {insights.conversationCount} {insights.conversationCount === 1 ? 'gesprek' : 'gesprekken'}</span></div>
        <span className={'tag ' + (mode === 'example' ? 'purple-tag' : 'neutral')}>{mode === 'example' ? 'Fictieve voorbeeldgegevens' : 'Centrale gesprekken'}</span>
      </div>
      <div className="insights-layout">
        <div className="insights-chart-panel">
          <p className="insights-chart-help" id="insights-chart-help">Kies een balk om de vragen te bekijken.</p>
          <ChartContainer className="insights-chart" config={{ count: { label: 'Vraagberichten', color: '#8a7253' } }} style={{ height: insights.topics.length * 54 + 38 }} role="group" aria-label="Vraagberichten per onderwerp" aria-describedby="insights-chart-help">
            <BarChart accessibilityLayer={false} data={insights.topics} layout="vertical" margin={{ top: 3, right: 32, left: 0, bottom: 0 }}>
              <CartesianGrid horizontal={false} stroke="#e7e3dd" strokeDasharray="3 4" />
              <XAxis type="number" domain={[0, maxCount]} allowDecimals={false} tickCount={Math.min(5, maxCount + 1)} axisLine={false} tickLine={false} tick={{ fill: '#756e65', fontSize: 12 }} />
              <YAxis type="category" dataKey="label" width={166} axisLine={false} tickLine={false} tick={{ fill: '#49453f', fontSize: 14 }} />
              <Bar dataKey="count" barSize={26} isAnimationActive={false} shape={(props: BarShapeProps) => {
                const topic = insights.topics[props.index];
                const isSelected = active.id === topic.id;
                return <g className="insights-bar" role="button" tabIndex={0} aria-pressed={isSelected} aria-controls="insights-topic-detail" aria-label={`${topic.label}: ${topic.count} ${topic.count === 1 ? 'vraagbericht' : 'vraagberichten'}. Bekijk de vragen.`} onClick={() => setSelected(topic.id)} onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); setSelected(topic.id); } }}>
                  <rect className="insights-bar-focus" x={props.x - 3} y={props.y - 8} width={props.width + 28} height={props.height + 16} rx={6} fill="transparent" />
                  <Rectangle x={props.x} y={props.y} width={props.width} height={props.height} radius={[0, 5, 5, 0]} fill={isSelected ? '#8a7253' : '#d8cbb7'} />
                  <text x={props.x + props.width + 9} y={props.y + props.height / 2} dominantBaseline="central" fill="#49453f" fontSize={14} fontWeight={600}>{topic.count}</text>
                </g>;
              }} />
            </BarChart>
          </ChartContainer>
          <span className="insights-axis-label">Aantal vraagberichten</span>
        </div>
        <div className="insights-detail" id="insights-topic-detail" aria-live="polite" aria-atomic="true">
          <div className="insights-detail-title"><h3>{active.label}</h3><span>{active.count} {active.count === 1 ? 'vraagbericht' : 'vraagberichten'}</span></div>
          <ul className="insights-questions">{active.questions.map(question => <li key={question.id}><p>“{question.text}”</p><span>{question.channel === 'website' ? <Globe2 size={13} /> : <MessageCircle size={13} />}{question.channel === 'website' ? 'Websitechat' : 'WhatsApp-demo'}</span></li>)}</ul>
          <div className="insights-suggestion"><div><Lightbulb size={17} /><strong>Suggestie voor de website</strong></div><p>{active.suggestion}</p></div>
        </div>
      </div>
    </>}
    <footer className="insights-footnote">Indeling op trefwoorden, zonder AI. Een vraagbericht kan bij meerdere onderwerpen meetellen. Begroetingen en antwoorden van de assistent tellen niet mee. {mode === 'example' ? 'Deze voorbeelden staan los van je gesprekken.' : 'De gegevens komen uit de centrale gespreksgeschiedenis.'}</footer>
  </section>;
}
