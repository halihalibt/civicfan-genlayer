"""Replay recorded model facts offline. The host double does not emulate GenVM."""
import json
import sys
import unittest
from pathlib import Path
from types import ModuleType, SimpleNamespace
from itertools import combinations, product


class Return:
    def __init__(self, result):
        self.calldata = result


def consensus(leader, validator):
    proposed = leader()
    assert validator(Return(proposed))
    assert not validator(Return("null"))
    assert not validator(ValueError())
    return proposed


host = ModuleType("genlayer")
host.gl = SimpleNamespace(
    Contract=object,
    public=SimpleNamespace(view=lambda f: f, write=lambda f: f),
    vm=SimpleNamespace(UserError=ValueError, Return=Return, run_nondet_unsafe=consensus),
    nondet=SimpleNamespace(),
    message=SimpleNamespace(sender_address=SimpleNamespace()),
)
host.TreeMap = dict
host.u32 = int
sys.modules["genlayer"] = host
import contract as c


class Checks(unittest.TestCase):
    def setUp(self):
        self.app = c.CivicFan()
        self.app.archive = {}
        self.app.count = 0
        self.data = json.loads(Path("evidence.json").read_text(encoding="utf8"))

    def replay(self):
        calls = self.data["transactions"][1:]
        self.assertEqual(len(calls), len(self.data["records"]))
        for tx, record in zip(calls, self.data["records"]):
            host.gl.message.sender_address.as_hex = tx["actor"]
            expected = record["state"]
            answer = {"rows": expected["rows"]}
            host.gl.nondet.exec_prompt = lambda *a, **k: answer
            getattr(self.app, tx["method"])(*tx["args"])
            result = self.app.inspect(record["id"])
            self.assertEqual(json.loads(result), expected)
        self.assertEqual(self.app.size(), max(r["id"] for r in self.data["records"]))
        self.assertEqual(self.app.inspect(0), "")

    def test_disagreement(self):
        calls = iter([{"fact": 1}, {"fact": 2}])
        host.gl.nondet.exec_prompt = lambda *a, **k: next(calls)
        with self.assertRaises(AssertionError):
            c.decide("blind", lambda x: x)
        self.assertEqual(self.app.size(), 0)

    def test_publication(self):
        self.replay()
        with self.assertRaises(ValueError):
            self.app.countersign(1, [0, 2])
        with self.assertRaises(ValueError):
            self.app.countersign(3, [0, 3])
        host.gl.message.sender_address.as_hex = json.loads(self.app.inspect(2))["clerk"]
        with self.assertRaises(ValueError):
            self.app.countersign(2, [0, 2, 4])

    def test_invalid_ballots(self):
        for value in ["10101", "111", "0002?", 5]:
            with self.assertRaises(ValueError):
                c.approvals({"rows": [value]}, 2 if value == "10101" else 1)

    def test_compare_against_all_coalitions(self):
        import random
        rng = random.Random(199)
        for _ in range(50):
            rows = ["".join(rng.choices("01", k=5)) for _ in range(6)]
            for k in (2, 3):
                for seats in combinations(range(5), k):
                    fails = False
                    for size in range(1, 7):
                        for bloc in combinations(rows, size):
                            common = sum(all(row[j] == "1" for row in bloc) for j in range(5))
                            owed = min(common, size * k // 6)
                            if all(sum(r[j] == "1" for j in seats) < owed for r in bloc):
                                fails = True
                                break
                        if fails:
                            break
                    self.assertEqual(bool(c.breach(rows, seats)), fails)
                result = c.audit(rows, list(range(k)))
                self.assertIsNone(c.breach(rows, result["recommended"]))
