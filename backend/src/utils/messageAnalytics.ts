import Message from "../models/Message";
import Conversation from "../models/Conversation";

export class MessageAnalytics {
  // Get conversation activity score
  static async getConversationActivity(
    conversationId: string,
    days: number = 7,
  ): Promise<number> {
    const dateFrom = new Date();
    dateFrom.setDate(dateFrom.getDate() - days);

    const messageCount = await Message.countDocuments({
      conversationId,
      createdAt: { $gte: dateFrom },
      deleted: false,
    });

    // Calculate activity score (messages per day)
    return Math.round((messageCount / days) * 10) / 10;
  }

  // Get response time statistics
  static async getResponseTimeStats(conversationId: string): Promise<any> {
    const messages = await Message.find({
      conversationId,
      deleted: false,
    })
      .sort({ createdAt: 1 })
      .limit(100)
      .lean();

    if (messages.length < 2) {
      return { avgResponseTime: null, medianResponseTime: null };
    }

    const responseTimes: number[] = [];

    for (let i = 1; i < messages.length; i++) {
      const prevMessage = messages[i - 1];
      const currMessage = messages[i];

      // Only calculate if different senders
      if (prevMessage.sender.toString() !== currMessage.sender.toString()) {
        const timeDiff =
          currMessage.createdAt.getTime() - prevMessage.createdAt.getDate();
        responseTimes.push(timeDiff);
      }
    }

    if (responseTimes.length === 0) {
      return { avgResponseTime: null, medianResponseTime: null };
    }

    // Calculate average
    const avg = responseTimes.reduce((a, b) => a + b, 0) / responseTimes.length;

    // Calculate median
    const sorted = responseTimes.sort((a, b) => a - b);
    const median = sorted[Math.floor(sorted.length) / 2];

    return {
      avgResponseTime: Math.round(avg / 1000),
      medianResponseTime: Math.round(median / 1000),
      sampleSize: responseTimes.length,
    };
  }

  // Get most active times
  static async getMostActiveTimes(conversationId: string): Promise<any> {
    const messages = await Message.aggregate([
      {
        $match: {
          conversationId: conversationId as any,
          deleted: false,
        },
      },
      {
        $project: {
          hour: { $hour: "$createdAt" },
          dayOdWeek: { $dayOfWeek: "$createdAt" },
        },
      },
      {
        $group: {
          _id: { hour: "$hour", dayOFWeek: "$dayOfWeek" },
          count: { $sum: 1 },
        },
      },
      { $sort: { count: -1 } },
      { $limit: 5 },
    ]);

    const dayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

    return messages.map((m) => ({
      time: `${dayNames[m._id.dayOfWeek - 1]} ${m._id.hour}:00`,
      count: m.count,
    }));
  }

  // Get emoji usage statistics
  static async getEmojiStats(conversationId: string): Promise<any> {
    const messages = await Message.find({
      conversationId,
      "reactions.0": { $exists: true },
    })
      .select("reactions")
      .lean();

    const emojiCount: { [emoji: string]: number } = {};

    messages.forEach((msg) => {
      msg.reactions.forEach((reaction) => {
        const emoji = reaction.emoji;
        emojiCount[emoji] = (emojiCount[emoji] || 0) + 1;
      });
    });

    // Sort by count
    const sorted = Object.entries(emojiCount)
      .sort(([, a], [, b]) => b - a)
      .slice(0, 10)
      .map(([emoji, count]) => ({ emoji, count }));

    return sorted;
  }
}
