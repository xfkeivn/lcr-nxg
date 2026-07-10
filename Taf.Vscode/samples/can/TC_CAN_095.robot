*** Settings ***
    Documentation        验证 gateway.dbc 中 PowerMsg.SleepRequest（休眠请求）信号值 >= 0
    Library        BuiltIn
    Library        CAN

*** Variables ***

*** Test Cases ***
CAN PowerMsg.SleepRequest 信号验证
    [Tags]    can    dbc    gateway    auto
    [Documentation]    验证 gateway.dbc 中 PowerMsg.SleepRequest（休眠请求）信号值 >= 0
    [Setup]    Run Keywords    Log    [TC_CAN_095] 准备 CAN 通道 ${CAN.Ch0}    AND    Log    DBC: gateway.dbc / PowerMsg (0x116)
    [Teardown]    Log    [TC_CAN_095] CAN 信号验证完成
    Log    开始验证 CAN.Gateway.PowerMsg.SleepRequest
    Assert Signal    ${CAN.Ch0}    ${CAN.Gateway.PowerMsg}    ${CAN.Gateway.PowerMsg.SleepRequest}    >= 0
    Log    CAN.Gateway.PowerMsg.SleepRequest 断言通过: >= 0

*** Keywords ***
