*** Settings ***
    Documentation        验证 gateway.dbc 中 TransMsg.TransTemp（变速箱油温）信号值 >= -40
    Library        BuiltIn
    Library        CAN

*** Variables ***

*** Test Cases ***
CAN TransMsg.TransTemp 信号验证
    [Tags]    can    dbc    gateway    auto
    [Documentation]    验证 gateway.dbc 中 TransMsg.TransTemp（变速箱油温）信号值 >= -40
    [Setup]    Run Keywords    Log    [TC_CAN_042] 准备 CAN 通道 ${CAN.Ch0}    AND    Log    DBC: gateway.dbc / TransMsg (0x109)
    [Teardown]    Log    [TC_CAN_042] CAN 信号验证完成
    Log    开始验证 CAN.Gateway.TransMsg.TransTemp
    Assert Signal    ${CAN.Ch0}    ${CAN.Gateway.TransMsg}    ${CAN.Gateway.TransMsg.TransTemp}    >= -40
    Log    CAN.Gateway.TransMsg.TransTemp 断言通过: >= -40

*** Keywords ***
