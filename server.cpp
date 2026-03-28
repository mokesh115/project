#define _WIN32_WINNT 0x0A00
#include <winsock2.h>
#include <windows.h>

#include <iostream>
#include <fstream>
#include <vector>
#include <mutex>
#include <string>
#include "httplib.h"

using namespace std;
using namespace httplib;

struct Order {
    int id;
    string item;
    string name;
    string status;
};

vector<Order> orders;
mutex mtx;
int idCounter = 1;


const int MAX_BUFFER = 5;   // buffer size limit


int main() {

    Server svr;

    // ---------- CORS Middleware ----------
    svr.set_post_routing_handler([](const Request&, Response& res) {
        res.set_header("Access-Control-Allow-Origin", "*");
        res.set_header("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS");
        res.set_header("Access-Control-Allow-Headers", "Content-Type");
    });

    // ---------- Handle OPTIONS requests ----------
    svr.Options("/.*", [](const Request&, Response& res) {
        res.set_header("Access-Control-Allow-Origin", "*");
        res.set_header("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS");
        res.set_header("Access-Control-Allow-Headers", "Content-Type");
        res.status = 200;
    });

    // ---------- Serve Frontend ----------
    svr.Get("/", [](const Request&, Response& res) {

        ifstream file("index.html");

        if(!file){
            res.status = 404;
            res.set_content("index.html not found","text/plain");
            return;
        }

        string content((istreambuf_iterator<char>(file)),
                        istreambuf_iterator<char>());

        res.set_content(content,"text/html");
    });

    // ---------- Producer (Place Order) ----------
  svr.Post("/order", [](const Request& req, Response& res){

    lock_guard<mutex> lock(mtx);   // MUTEX LOCK

    if(orders.size() >= MAX_BUFFER){
        res.set_content("Buffer full. Wait for kitchen.", "text/plain");
        return;
    }

    string item = req.get_param_value("item");
    string name = req.get_param_value("name");

    orders.push_back({idCounter++, item, name, "pending"});

    res.set_content("Order placed", "text/plain");
});
    // ---------- Get Queue ----------
    svr.Get("/orders", [](const Request&, Response& res){

        lock_guard<mutex> lock(mtx);

        string json="[";

        for(int i=0;i<orders.size();i++){

            json+="{";
            json+="\"id\":"+to_string(orders[i].id)+",";
            json+="\"item\":\""+orders[i].item+"\",";
            json+="\"name\":\""+orders[i].name+"\",";
            json+="\"status\":\""+orders[i].status+"\"";
            json+="}";

            if(i<orders.size()-1)
                json+=",";
        }

        json+="]";

        res.set_content(json,"application/json");
    });

    // ---------- Start Cooking ----------
svr.Post("/start", [](const Request&, Response& res){

    lock_guard<mutex> lock(mtx);

    if(orders.empty()){
        res.set_content("No orders to cook", "text/plain");
        return;
    }

    for(auto &o:orders){
        if(o.status=="pending"){
            o.status="cooking";
            break;
        }
    }

    res.set_content("Cooking started", "text/plain");
});

    // ---------- Mark Ready ----------
svr.Post("/ready", [](const Request&, Response& res){

    lock_guard<mutex> lock(mtx);

    for(auto &o:orders){
        if(o.status=="cooking"){
            o.status="ready";
            res.set_content("Order ready","text/plain");
            return;
        }
    }

    res.set_content("No order cooking","text/plain");
});
    // ---------- Serve Order ----------
svr.Post("/serve", [](const Request&, Response& res){

    lock_guard<mutex> lock(mtx);

    if(orders.empty()){
        res.set_content("No orders to serve","text/plain");
        return;
    }

    for(int i=0;i<orders.size();i++){
        if(orders[i].status=="ready"){
            orders.erase(orders.begin()+i);
            res.set_content("Order served","text/plain");
            return;
        }
    }

    res.set_content("No ready order","text/plain");
});

    cout<<"Server running at http://localhost:3000"<<endl;

    svr.set_mount_point("/", "./");
    
    svr.listen("0.0.0.0",3000);
}