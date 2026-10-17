const chaiHttp = require("chai-http");
const chai = require("chai");
const assert = chai.assert;
const server = require("../server");

chai.use(chaiHttp);

suite("Functional Tests", function () {
  let testThreadId;
  let testReplyId;

  test("POST /api/threads/{board}", function (done) {
    chai
      .request(server)
      .post("/api/threads/testboard")
      .redirects(0) // prevent automatic redirect to verify initial 302 status code
      .send({ text: "Test thread", delete_password: "pass123" })
      .end(function (err, res) {
        assert.equal(res.status, 302);
        done();
      });
  });

  test("GET /api/threads/{board}", function (done) {
    chai
      .request(server)
      .get("/api/threads/testboard")
      .end((err, res) => {
        assert.equal(res.status, 200);
        assert.isArray(res.body);
        assert.isAtMost(res.body.length, 10);
        testThreadId = res.body[0]._id; // capture thread ID for subsequent dependent tests
        done();
      });
  });

  test("DELETE /api/threads/{board} with wrong password", function (done) {
    chai
      .request(server)
      .delete("/api/threads/testboard")
      .send({ thread_id: testThreadId, delete_password: "wrongpass" })
      .end((err, res) => {
        assert.equal(res.text, "incorrect password");
        done();
      });
  });

  test("DELETE /api/threads/{board} with correct password", function (done) {
    chai
      .request(server)
      .post("/api/threads/testboard")
      .send({ text: "Thread to delete", delete_password: "delpass" })
      .end((err, res) => {
        chai
          .request(server)
          .get("/api/threads/testboard")
          .end((err, res) => {
            const delThreadId = res.body[0]._id;
            chai
              .request(server)
              .delete("/api/threads/testboard")
              .send({ thread_id: delThreadId, delete_password: "delpass" })
              .end((err, res) => {
                assert.equal(res.text, "success");
                done();
              });
          });
      });
  });

  test("PUT /api/threads/{board}", function (done) {
    chai
      .request(server)
      .put("/api/threads/testboard")
      .send({ thread_id: testThreadId })
      .end((err, res) => {
        assert.equal(res.text, "reported");
        done();
      });
  });

  test("POST /api/replies/{board}", function (done) {
    chai
      .request(server)
      .post("/api/replies/testboard")
      .send({
        text: "Test reply",
        delete_password: "replypass",
        thread_id: testThreadId,
      })
      .end((err, res) => {
        assert.equal(res.status, 200);
        done();
      });
  });

  test("GET /api/replies/{board}", function (done) {
    chai
      .request(server)
      .get("/api/replies/testboard")
      .query({ thread_id: testThreadId })
      .end((err, res) => {
        assert.equal(res.status, 200);
        assert.isObject(res.body);
        assert.isArray(res.body.replies);
        testReplyId = res.body.replies[0]._id; // capture reply ID for subsequent dependent tests
        done();
      });
  });

  test("DELETE /api/replies/{board} with wrong password", function (done) {
    chai
      .request(server)
      .delete("/api/replies/testboard")
      .send({
        thread_id: testThreadId,
        reply_id: testReplyId,
        delete_password: "wrongpass",
      })
      .end((err, res) => {
        assert.equal(res.text, "incorrect password");
        done();
      });
  });

  test("DELETE /api/replies/{board} with correct password", function (done) {
    chai
      .request(server)
      .delete("/api/replies/testboard")
      .send({
        thread_id: testThreadId,
        reply_id: testReplyId,
        delete_password: "replypass",
      })
      .end((err, res) => {
        assert.equal(res.text, "success");
        done();
      });
  });

  test("PUT /api/replies/{board}", function (done) {
    chai
      .request(server)
      .post("/api/replies/testboard")
      .send({
        text: "Reply to report",
        delete_password: "reportpass",
        thread_id: testThreadId,
      })
      .end((err, res) => {
        chai
          .request(server)
          .get("/api/replies/testboard")
          .query({ thread_id: testThreadId })
          .end((err, res) => {
            const reportReplyId = res.body.replies.slice(-1)[0]._id; // target most recently appended reply
            chai
              .request(server)
              .put("/api/replies/testboard")
              .send({ thread_id: testThreadId, reply_id: reportReplyId })
              .end((err, res) => {
                assert.equal(res.text, "reported");
                done();
              });
          });
      });
  });
});
