import type { ChatStatus, UIMessage } from "ai";
import { X } from "lucide-react";
import { useCallback, useEffect, useRef } from "react";
import {
	Conversation,
	ConversationContent,
	ConversationScrollButton,
} from "@/components/ai-elements/conversation";
import { Loader } from "@/components/ai-elements/loader";
import { Message, MessageContent } from "@/components/ai-elements/message";
import {
	Reasoning,
	ReasoningContent,
	ReasoningTrigger,
} from "@/components/ai-elements/reasoning";
import { Response } from "@/components/ai-elements/response";
import {
	Source,
	Sources,
	SourcesContent,
	SourcesTrigger,
} from "@/components/ai-elements/source";
import { CodeBlock } from "./ai-elements/code-block";
import {
	Tool,
	ToolContent,
	ToolHeader,
	ToolInput,
	ToolOutput,
} from "./ai-elements/tool";
import { Button } from "./ui/button";

interface ChatWindowProps {
	isOpen: boolean;
	onClose: () => void;

	messages: UIMessage[];
	status: ChatStatus;
}

type MessagePart = UIMessage["parts"][number];
type SourcePart = Extract<MessagePart, { type: "source-url" }>;
type DynamicToolPart = Extract<MessagePart, { type: "dynamic-tool" }>;

export function ChatWindow({
	isOpen,
	onClose,
	messages,
	status,
}: ChatWindowProps) {
	const messagesEndRef = useRef<HTMLDivElement>(null);

	const scrollToBottom = useCallback(() => {
		messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
	}, []);

	useEffect(() => {
		scrollToBottom();
	}, [scrollToBottom]);

	return (
		<div
			className={`fixed right-0 top-16 bottom-0 w-lg bg-white border-l border-slate-200 shadow-xl transform transition-transform duration-300 ease-in-out ${
				isOpen ? "translate-x-0" : "translate-x-full"
			} z-40`}
		>
			<div className="flex items-center justify-between border-b border-slate-200 p-4 bg-white">
				<h3 className="font-semibold text-lg">AI Assistant</h3>
				<Button variant="ghost" size="icon" onClick={onClose}>
					<X className="h-5 w-5" />
				</Button>
			</div>
			<div className="overflow-y-auto" style={{ height: "calc(100% - 136px)" }}>
				<Conversation className="h-full p-4">
					<ConversationContent>
						{messages.map((message) => {
							const isAssistant = message.role === "assistant";
							const sourceParts = isAssistant
								? message.parts.filter(
										(part): part is SourcePart => part.type === "source-url",
									)
								: [];
							const toolParts = isAssistant
								? message.parts.filter(
										(part): part is DynamicToolPart =>
											part.type === "dynamic-tool",
									)
								: [];

							return (
								<div key={message.id}>
									{isAssistant && (
										<>
											{sourceParts.length > 0 && (
												<Sources>
													<SourcesTrigger count={sourceParts.length} />
													<SourcesContent>
														{sourceParts.map((part, i) => (
															<Source
																key={`${message.id}-source-${i}`}
																href={part.url}
																title={part.url}
															/>
														))}
													</SourcesContent>
												</Sources>
											)}
											{toolParts.map((part, i) => (
												<Tool key={`${message.id}-tool-${i}`}>
													<ToolHeader
														type={`tool-${part.toolName}`}
														state={part.state}
													/>
													<ToolContent>
														<ToolInput input={part.input} />
														<ToolOutput
															output={
																<CodeBlock
																	code={JSON.stringify(part.output, null, 2)}
																	language="json"
																/>
															}
															errorText={part.errorText}
														/>
													</ToolContent>
												</Tool>
											))}
										</>
									)}

									<Message from={message.role} key={message.id}>
										<MessageContent>
											{message.parts.map((part, i) => {
												switch (part.type) {
													case "text":
														return (
															<Response key={`${message.id}-${i}`}>
																{part.text}
															</Response>
														);

													case "reasoning":
														return (
															<Reasoning
																key={`${message.id}-${i}`}
																className="w-full"
																isStreaming={status === "streaming"}
															>
																<ReasoningTrigger />
																<ReasoningContent>{part.text}</ReasoningContent>
															</Reasoning>
														);
													default:
														return null;
												}
											})}
										</MessageContent>
									</Message>
								</div>
							);
						})}
						{status === "submitted" && <Loader />}
					</ConversationContent>
					<ConversationScrollButton />
				</Conversation>
				<div ref={messagesEndRef} />
			</div>
		</div>
	);
}
