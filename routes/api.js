"use strict";
const Thread = require("../models/thread");

module.exports = function (app) {
  app
    .route("/api/threads/:board")
    .post(async (req, res) => {
      const { text, delete_password } = req.body;
      const board = req.params.board;
      try {
        const thread = new Thread({ board, text, delete_password });
        await thread.save();
        res.redirect(`/b/${board}/`);
      } catch (err) {
        res.status(500).send(err.message);
      }
    })
    .get(async (req, res) => {
      const board = req.params.board;
      try {
        // fetch 10 most recently bumped threads, excluding sensitive fields
        const threads = await Thread.find({ board })
          .sort({ bumped_on: -1 })
          .limit(10)
          .select("-delete_password -reported")
          .lean();

        threads.forEach((t) => {
          t.replycount = t.replies.length;
          // sort replies by recency, limit to latest 3, and strip sensitive fields
          t.replies = t.replies
            .sort((a, b) => new Date(b.created_on) - new Date(a.created_on))
            .slice(0, 3)
            .map((r) => {
              const { delete_password, reported, ...rest } = r;
              return rest;
            });
        });
        res.json(threads);
      } catch (err) {
        res.status(500).send(err.message);
      }
    })
    .delete(async (req, res) => {
      const { thread_id, delete_password } = req.body;
      try {
        const thread = await Thread.findById(thread_id);
        if (!thread || thread.delete_password !== delete_password) {
          return res.send("incorrect password");
        }
        await Thread.findByIdAndDelete(thread_id);
        res.send("success");
      } catch (err) {
        res.status(500).send(err.message);
      }
    })
    .put(async (req, res) => {
      const { thread_id } = req.body;
      try {
        const thread = await Thread.findById(thread_id);
        if (!thread) return res.status(404).send("thread not found");
        thread.reported = true;
        await thread.save();
        res.send("reported");
      } catch (err) {
        res.status(500).send(err.message);
      }
    });

  app
    .route("/api/replies/:board")
    .post(async (req, res) => {
      const { text, delete_password, thread_id } = req.body;
      const board = req.params.board;
      try {
        const now = new Date();
        const reply = {
          text,
          delete_password,
          created_on: now,
          reported: false,
        };

        // append reply to subdocument array and update parent thread's bump timestamp
        const updatedThread = await Thread.findByIdAndUpdate(
          thread_id,
          {
            $push: { replies: reply },
            $set: { bumped_on: now },
          },
          { new: true },
        );

        if (!updatedThread) return res.status(404).send("thread not found");
        res.redirect(`/b/${board}/${thread_id}`);
      } catch (err) {
        res.status(500).send(err.message);
      }
    })
    .get(async (req, res) => {
      const { thread_id } = req.query;
      try {
        const thread = await Thread.findById(thread_id)
          .select("-delete_password -reported")
          .lean();

        if (!thread) return res.status(404).send("thread not found");

        // clean sensitive data from all subdocument replies before responding
        thread.replies = thread.replies.map((r) => {
          const { delete_password, reported, ...rest } = r;
          return rest;
        });
        res.json(thread);
      } catch (err) {
        res.status(500).send(err.message);
      }
    })
    .delete(async (req, res) => {
      const { thread_id, reply_id, delete_password } = req.body;
      try {
        const thread = await Thread.findById(thread_id);
        if (!thread) return res.send("incorrect password");
        // use Mongoose subdocument helper to find specific reply
        const reply = thread.replies.id(reply_id);
        if (!reply || reply.delete_password !== delete_password) {
          return res.send("incorrect password");
        }
        // soft delete reply text rather than removing subdocument completely
        reply.text = "[deleted]";
        await thread.save();
        res.send("success");
      } catch (err) {
        res.status(500).send(err.message);
      }
    })
    .put(async (req, res) => {
      const { thread_id, reply_id } = req.body;
      try {
        const thread = await Thread.findById(thread_id);
        if (!thread) return res.status(404).send("thread not found");
        const reply = thread.replies.id(reply_id);
        if (!reply) return res.status(404).send("reply not found");
        reply.reported = true;
        await thread.save();
        res.send("reported");
      } catch (err) {
        res.status(500).send(err.message);
      }
    });
};
